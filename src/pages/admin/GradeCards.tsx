import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { FileText, Download, Search, Lock, Unlock, Eye } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import jsPDF from 'jspdf';
import 'jspdf-autotable';

interface Student {
  id: string;
  full_name: string;
  user_id_custom: string;
  branch: string;
  joining_year: number;
  email: string;
}

interface Course {
  id: string;
  course_name: string;
  course_code: string;
  credits: number;
}

interface Grade {
  id: string;
  student_id: string;
  course_id: string;
  grade: string;
  grade_numeric: number;
  faculty_id: string;
  component_type: string;
  weightage: number;
  academic_year: number;
  created_at: string;
  courses: Course;
  profiles: Student;
}

interface GradeCard {
  student: Student;
  grades: Grade[];
  gpa: number;
  totalCredits: number;
}

export default function GradeCards() {
  const [students, setStudents] = useState<Student[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [gradeCards, setGradeCards] = useState<GradeCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBranch, setSelectedBranch] = useState<string>('all');
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [selectedStudent, setSelectedStudent] = useState<string>('');
  const [previewMode, setPreviewMode] = useState<'student' | 'course'>('student');
  const [gradeEditLocked, setGradeEditLocked] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [studentsResponse, coursesResponse, gradesResponse] = await Promise.all([
        supabase.from('profiles').select('*').eq('role', 'student'),
        supabase.from('courses').select('*'),
        supabase.from('grades').select(`
          *,
          courses!course_id (id, course_name, course_code, credits),
          profiles!student_id (id, full_name, user_id_custom, branch, joining_year, email)
        `)
      ]);

      if (studentsResponse.error) throw studentsResponse.error;
      if (coursesResponse.error) throw coursesResponse.error;
      if (gradesResponse.error) throw gradesResponse.error;

      setStudents(studentsResponse.data || []);
      setCourses(coursesResponse.data || []);
      
      // Group grades by student
      const gradesByStudent = (gradesResponse.data || []).reduce((acc: Record<string, Grade[]>, grade) => {
        if (!acc[grade.student_id]) {
          acc[grade.student_id] = [];
        }
        // Add academic_year mapping for consistency with interface
        const gradeWithAcademicYear = { ...grade, academic_year: grade.semester };
        acc[grade.student_id].push(gradeWithAcademicYear);
        return acc;
      }, {});

      // Create grade cards
      const cards: GradeCard[] = studentsResponse.data?.map(student => {
        const studentGrades = gradesByStudent[student.id] || [];
        const totalCredits = studentGrades.reduce((sum, grade) => sum + (grade.courses?.credits || 0), 0);
        const weightedSum = studentGrades.reduce((sum, grade) => 
          sum + (grade.grade_numeric * (grade.courses?.credits || 0)), 0
        );
        const gpa = totalCredits > 0 ? weightedSum / totalCredits : 0;

        return {
          student,
          grades: studentGrades,
          gpa: parseFloat(gpa.toFixed(2)),
          totalCredits
        };
      }) || [];

      setGradeCards(cards);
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

  const toggleGradeLock = async () => {
    // This would update a system setting for grade editing lock
    setGradeEditLocked(!gradeEditLocked);
    toast({
      title: "Success",
      description: `Grade editing ${gradeEditLocked ? 'unlocked' : 'locked'}`,
    });
  };

  const exportGradeCardPDF = (gradeCard: GradeCard) => {
    const doc = new jsPDF();
    const { student, grades, gpa, totalCredits } = gradeCard;

    // Header
    doc.setFontSize(20);
    doc.text('IIIT RAICHUR UNIVERSITY', 105, 20, { align: 'center' });
    doc.setFontSize(16);
    doc.text('GRADE CARD', 105, 30, { align: 'center' });

    // Student Info
    doc.setFontSize(12);
    doc.text(`Student Name: ${student.full_name}`, 20, 50);
    doc.text(`Student ID: ${student.user_id_custom}`, 20, 60);
    doc.text(`Branch: ${student.branch}`, 20, 70);
    doc.text(`Joining Year: ${student.joining_year}`, 20, 80);

    // Academic Performance
    doc.text(`GPA: ${gpa}`, 120, 60);
    doc.text(`Total Credits: ${totalCredits}`, 120, 70);

    // Grades Table
    const tableData = grades.map(grade => [
      grade.courses?.course_code || 'N/A',
      grade.courses?.course_name || 'N/A',
      grade.courses?.credits?.toString() || '0',
      grade.grade,
      grade.grade_numeric.toString()
    ]);

    (doc as any).autoTable({
      head: [['Course Code', 'Course Name', 'Credits', 'Grade', 'Points']],
      body: tableData,
      startY: 100,
      styles: { fontSize: 10 },
      headStyles: { fillColor: [41, 128, 185] }
    });

    // Footer
    const finalY = (doc as any).lastAutoTable.finalY || 100;
    doc.text('Generated on: ' + new Date().toLocaleDateString(), 20, finalY + 20);
    doc.text('Signature: ___________________', 120, finalY + 20);

    doc.save(`grade_card_${student.user_id_custom}.pdf`);

    toast({
      title: "Success",
      description: "Grade card exported successfully",
    });
  };

  const filteredGradeCards = gradeCards.filter(card => {
    const matchesSearch = card.student.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         card.student.user_id_custom.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesBranch = selectedBranch === 'all' || card.student.branch === selectedBranch;
    return matchesSearch && matchesBranch;
  });

  const branches = [...new Set(students.map(s => s.branch))];
  const years = [...new Set(gradeCards.flatMap(gc => gc.grades.map(g => g.academic_year)))];

  if (loading) {
    return (
      <div className="container mx-auto p-6 space-y-6">
        <div className="flex items-center gap-2">
          <FileText className="h-6 w-6" />
          <h1 className="text-3xl font-bold">Grade Cards</h1>
        </div>
        <Card>
          <CardContent className="p-6">
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileText className="h-6 w-6" />
          <h1 className="text-3xl font-bold">Grade Cards</h1>
        </div>
        <Button onClick={toggleGradeLock} variant={gradeEditLocked ? "destructive" : "default"}>
          {gradeEditLocked ? <Lock className="h-4 w-4 mr-2" /> : <Unlock className="h-4 w-4 mr-2" />}
          {gradeEditLocked ? 'Unlock Editing' : 'Lock Editing'}
        </Button>
      </div>

      <Card className="bg-background/60 backdrop-blur-sm border-border/50">
        <CardHeader>
          <CardTitle>Search & Filters</CardTitle>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search students..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={selectedBranch} onValueChange={setSelectedBranch}>
              <SelectTrigger>
                <SelectValue placeholder="Filter by branch" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Branches</SelectItem>
                {branches.map(branch => (
                  <SelectItem key={branch} value={branch}>
                    {branch}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={selectedYear} onValueChange={setSelectedYear}>
              <SelectTrigger>
                <SelectValue placeholder="Filter by academic year" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Academic Years</SelectItem>
                {years.map(year => (
                  <SelectItem key={year} value={year.toString()}>
                    Academic Year {year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredGradeCards.map(gradeCard => (
          <Card key={gradeCard.student.id} className="bg-background/60 backdrop-blur-sm border-border/50">
            <CardHeader>
              <CardTitle className="text-lg">{gradeCard.student.full_name}</CardTitle>
              <div className="flex items-center justify-between">
                <Badge variant="outline">{gradeCard.student.user_id_custom}</Badge>
                <Badge>{gradeCard.student.branch} {gradeCard.student.joining_year}</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-sm text-muted-foreground">GPA</div>
                  <div className="text-xl font-bold">{gradeCard.gpa}</div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Credits</div>
                  <div className="text-xl font-bold">{gradeCard.totalCredits}</div>
                </div>
              </div>
              
              <Separator />
              
              <div className="space-y-2">
                <div className="text-sm font-medium">Recent Grades</div>
                {gradeCard.grades.slice(0, 3).map(grade => (
                  <div key={grade.id} className="flex justify-between text-sm">
                    <span className="truncate">{grade.courses?.course_code}</span>
                    <Badge variant="secondary">{grade.grade}</Badge>
                  </div>
                ))}
                {gradeCard.grades.length > 3 && (
                  <div className="text-xs text-muted-foreground">
                    +{gradeCard.grades.length - 3} more courses
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-2">
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={() => exportGradeCardPDF(gradeCard)}
                  className="flex-1"
                >
                  <Download className="h-3 w-3 mr-1" />
                  PDF
                </Button>
                <Button 
                  size="sm" 
                  variant="outline"
                  className="flex-1"
                >
                  <Eye className="h-3 w-3 mr-1" />
                  Preview
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredGradeCards.length === 0 && (
        <Card className="bg-background/60 backdrop-blur-sm border-border/50">
          <CardContent className="p-12 text-center">
            <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No Grade Cards Found</h3>
            <p className="text-muted-foreground">
              Try adjusting your search criteria or check if grades have been entered for students.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}