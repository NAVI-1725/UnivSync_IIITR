import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useYearLogic } from '@/hooks/useYearLogic';
import { toast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { 
  Download, 
  Filter, 
  FileText, 
  Eye,
  BarChart3,
  Users,
  BookOpen,
  GraduationCap,
  CheckCircle,
  XCircle
} from 'lucide-react';

interface GradeRecord {
  id: string;
  student_id: string;
  course_id: string;
  faculty_id: string;
  grade: string;
  grade_numeric: number;
  academic_year: number;
  joining_year?: number;
  is_final: boolean;
  component_type: string;
  created_at: string;
  student_profile?: {
    user_id_custom: string;
    full_name: string;
    branch: string;
    joining_year?: number;
  };
  course?: {
    course_code: string;
    course_name: string;
    credits: number;
    branch: string;
  };
  faculty_profile?: {
    user_id_custom: string;
    full_name: string;
  };
}

interface FilterState {
  joining_year: string;
  branch: string;
  course_id: string;
  faculty_id: string;
  academicYear: string;
  grade_range_min: string;
  grade_range_max: string;
  is_final: string;
}

const GradeReports = () => {
  const { userProfile } = useAuth();
  const { getStudentYearDisplay } = useYearLogic();
  const [gradeRecords, setGradeRecords] = useState<GradeRecord[]>([]);
  const [filteredRecords, setFilteredRecords] = useState<GradeRecord[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [faculty, setFaculty] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedColumns, setSelectedColumns] = useState({
    student_id: true,
    student_name: true,
    branch: true,
    year: true,
    course_code: true,
    course_name: true,
    faculty: false,
    grade: true,
    grade_numeric: true,
    credits: false,
    academicYear: true,
    component_type: false,
    is_final: false
  });
  
  const [filters, setFilters] = useState<FilterState>({
    joining_year: '',
    branch: '',
    course_id: '',
    faculty_id: '',
    academicYear: '',
    grade_range_min: '',
    grade_range_max: '',
    is_final: ''
  });

  const branches = ['cs', 'ece', 'ee', 'me', 'ce', 'it', 'bt', 'ch'];
  const joiningYears = [2021, 2022, 2023, 2024, 2025];
  const academicYears = [2021, 2022, 2023, 2024, 2025];

  useEffect(() => {
    Promise.all([fetchGradeRecords(), fetchCourses(), fetchFaculty()]);
  }, []);

  useEffect(() => {
    applyFilters();
  }, [gradeRecords, filters]);

  const fetchGradeRecords = async () => {
    try {
      setLoading(true);
      
      const { data: grades, error: gradesError } = await supabase
        .from('grades')
        .select(`
          id,
          student_id,
          course_id,
          faculty_id,
          grade,
          grade_numeric,
          semester,
          joining_year,
          is_final,
          component_type,
          created_at
        `)
        .order('created_at', { ascending: false });

      if (gradesError) throw gradesError;

      // Fetch student profiles
      const studentIds = grades?.map(g => g.student_id).filter(Boolean) || [];
      const { data: studentProfiles, error: studentError } = await supabase
        .from('profiles')
        .select('id, user_id_custom, full_name, branch, joining_year')
        .in('id', studentIds)
        .eq('role', 'student');

      if (studentError) throw studentError;

      // Fetch faculty profiles
      const facultyIds = grades?.map(g => g.faculty_id).filter(Boolean) || [];
      const { data: facultyProfiles, error: facultyError } = await supabase
        .from('profiles')
        .select('id, user_id_custom, full_name')
        .in('id', facultyIds)
        .eq('role', 'faculty');

      if (facultyError) throw facultyError;

      // Fetch courses
      const courseIds = grades?.map(g => g.course_id).filter(Boolean) || [];
      const { data: coursesData, error: coursesError } = await supabase
        .from('courses')
        .select('id, course_code, course_name, credits, branch')
        .in('id', courseIds);

      if (coursesError) throw coursesError;

      const enrichedGrades = grades?.map(grade => ({
        ...grade,
        academic_year: grade.semester, // Map semester to academic_year for consistency
        student_profile: studentProfiles?.find(p => p.id === grade.student_id),
        faculty_profile: facultyProfiles?.find(p => p.id === grade.faculty_id),
        course: coursesData?.find(c => c.id === grade.course_id)
      })) || [];

      setGradeRecords(enrichedGrades);
    } catch (error) {
      console.error('Error fetching grade records:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch grade records',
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
        .select('id, course_code, course_name, branch')
        .eq('is_active', true)
        .order('course_code');

      if (error) throw error;
      setCourses(data || []);
    } catch (error) {
      console.error('Error fetching courses:', error);
    }
  };

  const fetchFaculty = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, user_id_custom, full_name')
        .eq('role', 'faculty')
        .eq('is_active', true)
        .order('full_name');

      if (error) throw error;
      setFaculty(data || []);
    } catch (error) {
      console.error('Error fetching faculty:', error);
    }
  };

  const applyFilters = () => {
    let filtered = gradeRecords;

    if (filters.joining_year) {
      filtered = filtered.filter(record => 
        record.student_profile?.joining_year?.toString() === filters.joining_year
      );
    }
    if (filters.branch) {
      filtered = filtered.filter(record => record.student_profile?.branch === filters.branch);
    }
    if (filters.course_id) {
      filtered = filtered.filter(record => record.course_id === filters.course_id);
    }
    if (filters.faculty_id) {
      filtered = filtered.filter(record => record.faculty_id === filters.faculty_id);
    }
    if (filters.academicYear) {
      filtered = filtered.filter(record => record.academic_year?.toString() === filters.academicYear);
    }
    if (filters.grade_range_min) {
      filtered = filtered.filter(record => record.grade_numeric >= parseFloat(filters.grade_range_min));
    }
    if (filters.grade_range_max) {
      filtered = filtered.filter(record => record.grade_numeric <= parseFloat(filters.grade_range_max));
    }
    if (filters.is_final) {
      const isFinaValue = filters.is_final === 'true';
      filtered = filtered.filter(record => record.is_final === isFinaValue);
    }

    setFilteredRecords(filtered);
  };

  const exportToPDF = () => {
    const doc = new jsPDF('landscape');
    
    // Add header
    doc.setFontSize(20);
    doc.text('IIIT Raichur - Grade Reports', 20, 20);
    doc.setFontSize(12);
    doc.text(`Generated by: ${userProfile?.user_id_custom}`, 20, 30);
    doc.text(`Generated at: ${new Date().toLocaleString()}`, 20, 35);
    
    // Prepare table data
    const tableColumns: string[] = [];
    const columnKeys: string[] = [];
    
    if (selectedColumns.student_id) { tableColumns.push('Student ID'); columnKeys.push('student_id'); }
    if (selectedColumns.student_name) { tableColumns.push('Student Name'); columnKeys.push('student_name'); }
    if (selectedColumns.branch) { tableColumns.push('Branch'); columnKeys.push('branch'); }
    if (selectedColumns.year) { tableColumns.push('Year'); columnKeys.push('year'); }
    if (selectedColumns.course_code) { tableColumns.push('Course Code'); columnKeys.push('course_code'); }
    if (selectedColumns.course_name) { tableColumns.push('Course Name'); columnKeys.push('course_name'); }
    if (selectedColumns.faculty) { tableColumns.push('Faculty'); columnKeys.push('faculty'); }
    if (selectedColumns.grade) { tableColumns.push('Grade'); columnKeys.push('grade'); }
    if (selectedColumns.grade_numeric) { tableColumns.push('GPA'); columnKeys.push('grade_numeric'); }
    if (selectedColumns.credits) { tableColumns.push('Credits'); columnKeys.push('credits'); }
    if (selectedColumns.academicYear) { tableColumns.push('Academic Year'); columnKeys.push('academic_year'); }
    if (selectedColumns.component_type) { tableColumns.push('Component'); columnKeys.push('component_type'); }
    if (selectedColumns.is_final) { tableColumns.push('Final'); columnKeys.push('is_final'); }

    const tableRows = filteredRecords.map(record => {
      const row: any[] = [];
      columnKeys.forEach(key => {
        switch (key) {
          case 'student_id':
            row.push(record.student_profile?.user_id_custom || 'N/A');
            break;
          case 'student_name':
            row.push(record.student_profile?.full_name || 'N/A');
            break;
          case 'branch':
            row.push(record.student_profile?.branch?.toUpperCase() || 'N/A');
            break;
          case 'year':
            if (record.student_profile?.joining_year) {
              row.push(getStudentYearDisplay(record.student_profile.joining_year, record.student_profile.branch as any));
            } else {
              row.push('N/A');
            }
            break;
          case 'course_code':
            row.push(record.course?.course_code || 'N/A');
            break;
          case 'course_name':
            row.push(record.course?.course_name || 'N/A');
            break;
          case 'faculty':
            row.push(record.faculty_profile?.full_name || 'N/A');
            break;
          case 'grade':
            row.push(record.grade);
            break;
          case 'grade_numeric':
            row.push(record.grade_numeric.toFixed(2));
            break;
          case 'credits':
            row.push(record.course?.credits || 0);
            break;
          case 'academic_year':
            row.push(record.academic_year);
            break;
          case 'component_type':
            row.push(record.component_type);
            break;
          case 'is_final':
            row.push(record.is_final ? 'Yes' : 'No');
            break;
          default:
            row.push('');
        }
      });
      return row;
    });

    autoTable(doc, {
      head: [tableColumns],
      body: tableRows,
      startY: 45,
      styles: { fontSize: 7 },
      headStyles: { fillColor: [41, 128, 185] },
    });

    // Add footer
    const pageCount = (doc as any).internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.text(`Page ${i} of ${pageCount}`, doc.internal.pageSize.width - 30, doc.internal.pageSize.height - 10);
    }

    doc.save(`grade-reports-${format(new Date(), 'yyyy-MM-dd')}.pdf`);
    
    toast({
      title: 'Export Successful',
      description: 'Grade reports exported to PDF successfully',
    });
  };

  const exportToCSV = () => {
    const headers: string[] = [];
    const keys: string[] = [];
    
    if (selectedColumns.student_id) { headers.push('Student ID'); keys.push('student_id'); }
    if (selectedColumns.student_name) { headers.push('Student Name'); keys.push('student_name'); }
    if (selectedColumns.branch) { headers.push('Branch'); keys.push('branch'); }
    if (selectedColumns.year) { headers.push('Year'); keys.push('year'); }
    if (selectedColumns.course_code) { headers.push('Course Code'); keys.push('course_code'); }
    if (selectedColumns.course_name) { headers.push('Course Name'); keys.push('course_name'); }
    if (selectedColumns.faculty) { headers.push('Faculty'); keys.push('faculty'); }
    if (selectedColumns.grade) { headers.push('Grade'); keys.push('grade'); }
    if (selectedColumns.grade_numeric) { headers.push('GPA'); keys.push('grade_numeric'); }
    if (selectedColumns.credits) { headers.push('Credits'); keys.push('credits'); }
    if (selectedColumns.academicYear) { headers.push('Academic Year'); keys.push('academic_year'); }
    if (selectedColumns.component_type) { headers.push('Component'); keys.push('component_type'); }
    if (selectedColumns.is_final) { headers.push('Final'); keys.push('is_final'); }

    const csvContent = [
      headers.join(','),
      ...filteredRecords.map(record => 
        keys.map(key => {
          let value = '';
          switch (key) {
            case 'student_id':
              value = record.student_profile?.user_id_custom || 'N/A';
              break;
            case 'student_name':
              value = `"${record.student_profile?.full_name || 'N/A'}"`;
              break;
            case 'branch':
              value = record.student_profile?.branch || 'N/A';
              break;
            case 'year':
              if (record.student_profile?.joining_year) {
                value = getStudentYearDisplay(record.student_profile.joining_year, record.student_profile.branch as any);
              } else {
                value = 'N/A';
              }
              break;
            case 'course_code':
              value = record.course?.course_code || 'N/A';
              break;
            case 'course_name':
              value = `"${record.course?.course_name || 'N/A'}"`;
              break;
            case 'faculty':
              value = `"${record.faculty_profile?.full_name || 'N/A'}"`;
              break;
            case 'grade':
              value = record.grade;
              break;
            case 'grade_numeric':
              value = record.grade_numeric.toString();
              break;
            case 'credits':
              value = (record.course?.credits || 0).toString();
              break;
            case 'academic_year':
              value = record.academic_year.toString();
              break;
            case 'component_type':
              value = record.component_type;
              break;
            case 'is_final':
              value = record.is_final ? 'Yes' : 'No';
              break;
          }
          return value;
        }).join(',')
      )
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `grade-reports-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);

    toast({
      title: 'Export Successful',
      description: 'Grade reports exported to CSV successfully',
    });
  };

  const getGradeBadge = (grade: string, gradeNumeric: number) => {
    if (gradeNumeric >= 9.0) {
      return <Badge className="bg-green-600">A+</Badge>;
    } else if (gradeNumeric >= 8.0) {
      return <Badge className="bg-green-500">A</Badge>;
    } else if (gradeNumeric >= 7.0) {
      return <Badge className="bg-blue-500">B+</Badge>;
    } else if (gradeNumeric >= 6.0) {
      return <Badge className="bg-blue-400">B</Badge>;
    } else if (gradeNumeric >= 5.0) {
      return <Badge className="bg-yellow-500">C</Badge>;
    } else {
      return <Badge variant="destructive">F</Badge>;
    }
  };

  return (
    <AppLayout>
      <div className="container mx-auto p-6">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-bold">Grade Reports</h1>
            <p className="text-muted-foreground">
              Generate and export comprehensive grade reports with advanced filtering
            </p>
          </div>
          <div className="flex gap-2">
            <Button onClick={exportToCSV} variant="outline">
              <Download className="w-4 h-4 mr-2" />
              Export CSV
            </Button>
            <Button onClick={exportToPDF}>
              <FileText className="w-4 h-4 mr-2" />
              Export PDF
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Filters Panel */}
          <Card className="lg:col-span-1">
            <CardHeader>
              <CardTitle className="flex items-center">
                <Filter className="w-4 h-4 mr-2" />
                Filters
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Joining Year</Label>
                <Select value={filters.joining_year} onValueChange={(value) => setFilters({...filters, joining_year: value})}>
                  <SelectTrigger>
                    <SelectValue placeholder="All years" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All years</SelectItem>
                    {joiningYears.map(year => (
                      <SelectItem key={year} value={year.toString()}>{year}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Branch</Label>
                <Select value={filters.branch} onValueChange={(value) => setFilters({...filters, branch: value})}>
                  <SelectTrigger>
                    <SelectValue placeholder="All branches" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All branches</SelectItem>
                    {branches.map(branch => (
                      <SelectItem key={branch} value={branch}>{branch.toUpperCase()}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Course</Label>
                <Select value={filters.course_id} onValueChange={(value) => setFilters({...filters, course_id: value})}>
                  <SelectTrigger>
                    <SelectValue placeholder="All courses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All courses</SelectItem>
                    {courses.map(course => (
                      <SelectItem key={course.id} value={course.id}>
                        {course.course_code} - {course.course_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Faculty</Label>
                <Select value={filters.faculty_id} onValueChange={(value) => setFilters({...filters, faculty_id: value})}>
                  <SelectTrigger>
                    <SelectValue placeholder="All faculty" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All faculty</SelectItem>
                    {faculty.map(fac => (
                      <SelectItem key={fac.id} value={fac.id}>
                        {fac.full_name} ({fac.user_id_custom})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Academic Year</Label>
                <Select value={filters.academicYear} onValueChange={(value) => setFilters({...filters, academicYear: value})}>
                  <SelectTrigger>
                    <SelectValue placeholder="All academic years" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All academic years</SelectItem>
                    {academicYears.map(year => (
                      <SelectItem key={year} value={year.toString()}>{year}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Grade Range</Label>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    placeholder="Min"
                    min="0"
                    max="10"
                    step="0.1"
                    value={filters.grade_range_min}
                    onChange={(e) => setFilters({...filters, grade_range_min: e.target.value})}
                  />
                  <Input
                    type="number"
                    placeholder="Max"
                    min="0"
                    max="10"
                    step="0.1"
                    value={filters.grade_range_max}
                    onChange={(e) => setFilters({...filters, grade_range_max: e.target.value})}
                  />
                </div>
              </div>

              <div>
                <Label>Final Grades Only</Label>
                <Select value={filters.is_final} onValueChange={(value) => setFilters({...filters, is_final: value})}>
                  <SelectTrigger>
                    <SelectValue placeholder="All grades" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All grades</SelectItem>
                    <SelectItem value="true">Final grades only</SelectItem>
                    <SelectItem value="false">Non-final grades</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Column Selection</Label>
                <div className="space-y-2 mt-2">
                  {Object.entries(selectedColumns).map(([key, value]) => (
                    <div key={key} className="flex items-center space-x-2">
                      <Checkbox
                        id={key}
                        checked={value}
                        onCheckedChange={(checked) =>
                          setSelectedColumns({...selectedColumns, [key]: checked})
                        }
                      />
                      <Label htmlFor={key} className="text-sm">
                        {key.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
                      </Label>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Results Panel */}
          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle className="flex items-center">
                <BarChart3 className="w-4 h-4 mr-2" />
                Grade Records ({filteredRecords.length})
              </CardTitle>
              <CardDescription>
                Showing {filteredRecords.length} of {gradeRecords.length} total records
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex justify-center items-center h-32">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {selectedColumns.student_id && <TableHead>Student ID</TableHead>}
                        {selectedColumns.student_name && <TableHead>Student Name</TableHead>}
                        {selectedColumns.branch && <TableHead>Branch</TableHead>}
                        {selectedColumns.year && <TableHead>Year</TableHead>}
                        {selectedColumns.course_code && <TableHead>Course Code</TableHead>}
                        {selectedColumns.course_name && <TableHead>Course Name</TableHead>}
                        {selectedColumns.faculty && <TableHead>Faculty</TableHead>}
                        {selectedColumns.grade && <TableHead>Grade</TableHead>}
                        {selectedColumns.grade_numeric && <TableHead>GPA</TableHead>}
                        {selectedColumns.credits && <TableHead>Credits</TableHead>}
                        {selectedColumns.academicYear && <TableHead>Academic Year</TableHead>}
                        {selectedColumns.component_type && <TableHead>Component</TableHead>}
                        {selectedColumns.is_final && <TableHead>Final</TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRecords.map((record) => (
                        <TableRow key={record.id}>
                          {selectedColumns.student_id && (
                            <TableCell className="font-mono">
                              {record.student_profile?.user_id_custom || 'N/A'}
                            </TableCell>
                          )}
                          {selectedColumns.student_name && (
                            <TableCell>{record.student_profile?.full_name || 'N/A'}</TableCell>
                          )}
                          {selectedColumns.branch && (
                            <TableCell>
                              <Badge variant="outline">
                                {record.student_profile?.branch?.toUpperCase() || 'N/A'}
                              </Badge>
                            </TableCell>
                          )}
                          {selectedColumns.year && (
                            <TableCell>
                              {record.student_profile?.joining_year ? 
                                getStudentYearDisplay(record.student_profile.joining_year, record.student_profile.branch as any) : 
                                'N/A'}
                            </TableCell>
                          )}
                          {selectedColumns.course_code && (
                            <TableCell className="font-mono">{record.course?.course_code || 'N/A'}</TableCell>
                          )}
                          {selectedColumns.course_name && (
                            <TableCell className="max-w-xs truncate">{record.course?.course_name || 'N/A'}</TableCell>
                          )}
                          {selectedColumns.faculty && (
                            <TableCell>{record.faculty_profile?.full_name || 'N/A'}</TableCell>
                          )}
                          {selectedColumns.grade && (
                            <TableCell>{getGradeBadge(record.grade, record.grade_numeric)}</TableCell>
                          )}
                          {selectedColumns.grade_numeric && (
                            <TableCell className="font-mono">{record.grade_numeric.toFixed(2)}</TableCell>
                          )}
                          {selectedColumns.credits && (
                            <TableCell>{record.course?.credits || 0}</TableCell>
                          )}
                          {selectedColumns.academicYear && (
                            <TableCell>{record.academic_year}</TableCell>
                          )}
                          {selectedColumns.component_type && (
                            <TableCell>
                              <Badge variant="secondary">{record.component_type}</Badge>
                            </TableCell>
                          )}
                          {selectedColumns.is_final && (
                            <TableCell>
                              {record.is_final ? 
                                <CheckCircle className="w-4 h-4 text-green-600" /> : 
                                <XCircle className="w-4 h-4 text-gray-400" />
                              }
                            </TableCell>
                          )}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
};

export default GradeReports;