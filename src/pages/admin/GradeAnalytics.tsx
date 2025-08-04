import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { supabase } from '@/integrations/supabase/client';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell } from 'recharts';
import { TrendingUp, TrendingDown, Users, Award, BookOpen, Download, Filter, BarChart3, PieChartIcon, Activity } from 'lucide-react';
import * as Papa from 'papaparse';
import { toast } from 'sonner';

interface GradeData {
  id: string;
  student_id: string;
  course_id: string;
  grade: string;
  grade_numeric: number;
  academic_year: number;
  faculty_id: string;
  created_at: string;
  student_name?: string;
  course_name?: string;
  course_code?: string;
  branch?: string;
  year?: number;
  faculty_name?: string;
}

interface FilterState {
  branch: string;
  academicYear: string;
  year: string;
  course: string;
  faculty: string;
  dateRange: string;
}

const GradeAnalytics = () => {
  const [filters, setFilters] = useState<FilterState>({
    branch: 'all',
    academicYear: 'all',
    year: 'all',
    course: 'all',
    faculty: 'all',
    dateRange: 'all'
  });

  const [searchTerm, setSearchTerm] = useState('');

  // Fetch grade data with student, course, and faculty details
  const { data: gradeData = [], isLoading } = useQuery({
    queryKey: ['grade-analytics', filters],
    queryFn: async () => {
      let query = supabase
        .from('grades')
        .select(`
          *,
          profiles!grades_student_id_fkey(full_name, branch, year),
          courses(course_name, course_code, branch),
          faculty:profiles!grades_faculty_id_fkey(full_name)
        `);

      // Apply filters
      if (filters.academicYear !== 'all') {
        query = query.eq('semester', parseInt(filters.academicYear));
      }
      
      if (filters.year !== 'all') {
        query = query.eq('profiles.year', parseInt(filters.year));
      }

      if (filters.branch !== 'all') {
        query = query.eq('courses.branch', filters.branch as any);
      }

      const { data, error } = await query.order('created_at', { ascending: false });
      
      if (error) throw error;
      
      return data?.map(grade => ({
        ...grade,
        student_name: grade.profiles?.full_name,
        course_name: grade.courses?.course_name,
        course_code: grade.courses?.course_code,
        branch: grade.profiles?.branch || grade.courses?.branch,
        year: grade.profiles?.year,
        faculty_name: grade.faculty?.full_name
      })) || [];
    }
  });

  // Filter data based on search term
  const filteredData = useMemo(() => {
    return gradeData.filter(item => 
      !searchTerm || 
      item.student_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.course_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.course_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.faculty_name?.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [gradeData, searchTerm]);

  // Calculate analytics
  const analytics = useMemo(() => {
    const totalGrades = filteredData.length;
    const avgGrade = totalGrades > 0 ? filteredData.reduce((sum, g) => sum + g.grade_numeric, 0) / totalGrades : 0;
    
    // Grade distribution
    const gradeDistribution = ['A+', 'A', 'B+', 'B', 'C+', 'C', 'D', 'F'].map(grade => ({
      grade,
      count: filteredData.filter(g => g.grade === grade).length,
      percentage: totalGrades > 0 ? (filteredData.filter(g => g.grade === grade).length / totalGrades * 100).toFixed(1) : '0'
    }));

    // Branch performance
    const branchPerformance = Object.entries(
      filteredData.reduce((acc, g) => {
        const branch = g.branch || 'Unknown';
        if (!acc[branch]) acc[branch] = { grades: [], count: 0 };
        acc[branch].grades.push(g.grade_numeric);
        acc[branch].count++;
        return acc;
      }, {} as Record<string, { grades: number[], count: number }>)
    ).map(([branch, data]) => ({
      branch,
      avgGrade: data.grades.length > 0 ? (data.grades.reduce((a, b) => a + b, 0) / data.grades.length).toFixed(2) : '0',
      totalStudents: data.count,
      passRate: data.grades.length > 0 ? ((data.grades.filter(g => g >= 2.0).length / data.grades.length) * 100).toFixed(1) : '0'
    }));

    // Course performance
    const coursePerformance = Object.entries(
      filteredData.reduce((acc, g) => {
        const courseKey = `${g.course_code} - ${g.course_name}`;
        if (!acc[courseKey]) acc[courseKey] = { grades: [], count: 0 };
        acc[courseKey].grades.push(g.grade_numeric);
        acc[courseKey].count++;
        return acc;
      }, {} as Record<string, { grades: number[], count: number }>)
    ).map(([course, data]) => ({
      course: course.length > 40 ? course.substring(0, 40) + '...' : course,
      fullCourse: course,
      avgGrade: data.grades.length > 0 ? (data.grades.reduce((a, b) => a + b, 0) / data.grades.length).toFixed(2) : '0',
      totalStudents: data.count,
      passRate: data.grades.length > 0 ? ((data.grades.filter(g => g >= 2.0).length / data.grades.length) * 100).toFixed(1) : '0'
    })).sort((a, b) => parseFloat(b.avgGrade) - parseFloat(a.avgGrade));

    // Faculty performance
    const facultyPerformance = Object.entries(
      filteredData.reduce((acc, g) => {
        const faculty = g.faculty_name || 'Unknown';
        if (!acc[faculty]) acc[faculty] = { grades: [], count: 0 };
        acc[faculty].grades.push(g.grade_numeric);
        acc[faculty].count++;
        return acc;
      }, {} as Record<string, { grades: number[], count: number }>)
    ).map(([faculty, data]) => ({
      faculty,
      avgGrade: data.grades.length > 0 ? (data.grades.reduce((a, b) => a + b, 0) / data.grades.length).toFixed(2) : '0',
      totalStudents: data.count,
      coursesHandled: new Set(filteredData.filter(g => g.faculty_name === faculty).map(g => g.course_id)).size
    })).sort((a, b) => parseFloat(b.avgGrade) - parseFloat(a.avgGrade));

    // Academic Year trends
    const yearTrends = Object.entries(
      filteredData.reduce((acc, g) => {
        const year = g.semester;
        if (!acc[year]) acc[year] = { grades: [], count: 0 };
        acc[year].grades.push(g.grade_numeric);
        acc[year].count++;
        return acc;
      }, {} as Record<number, { grades: number[], count: number }>)
    ).map(([year, data]) => ({
      year: `Year ${year}`,
      avgGrade: data.grades.length > 0 ? (data.grades.reduce((a, b) => a + b, 0) / data.grades.length).toFixed(2) : '0',
      totalStudents: data.count,
      passRate: data.grades.length > 0 ? parseFloat(((data.grades.filter(g => g >= 2.0).length / data.grades.length) * 100).toFixed(1)) : 0
    })).sort((a, b) => parseInt(a.year.split(' ')[1]) - parseInt(b.year.split(' ')[1]));

    return {
      totalGrades,
      avgGrade: avgGrade.toFixed(2),
      gradeDistribution,
      branchPerformance,
      coursePerformance,
      facultyPerformance,
      yearTrends,
      passRate: totalGrades > 0 ? ((filteredData.filter(g => g.grade_numeric >= 2.0).length / totalGrades) * 100).toFixed(1) : '0'
    };
  }, [filteredData]);

  // Export functions
  const exportToCSV = (data: any[], filename: string) => {
    const csv = Papa.unparse(data);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `${filename}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`${filename}.csv exported successfully`);
  };

  const handleFilter = (key: keyof FilterState, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const clearFilters = () => {
    setFilters({
      branch: 'all',
      academicYear: 'all',
      year: 'all',
      course: 'all',
      faculty: 'all',
      dateRange: 'all'
    });
    setSearchTerm('');
  };

  const COLORS = ['hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))', 'hsl(var(--chart-5))'];

  if (isLoading) {
    return (
      <AppLayout>
        <div className="p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h1 className="text-3xl font-bold bg-gradient-primary bg-clip-text text-transparent">Grade Analytics</h1>
          </div>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {[...Array(4)].map((_, i) => (
              <Card key={i} className="animate-pulse">
                <CardContent className="p-6">
                  <div className="h-4 bg-muted rounded w-3/4 mb-2"></div>
                  <div className="h-8 bg-muted rounded w-1/2"></div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-primary bg-clip-text text-transparent">Grade Analytics</h1>
          <p className="text-muted-foreground">Comprehensive grade performance analysis and insights</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button 
            onClick={() => exportToCSV(filteredData, 'grade-analytics-full')}
            className="shadow-soft hover:shadow-medium transition-all"
          >
            <Download className="w-4 h-4 mr-2" />
            Export All Data
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="shadow-soft border-0 bg-gradient-card">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2">
            <Filter className="w-5 h-5 text-primary" />
            <CardTitle className="text-lg">Filters & Search</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="space-y-2">
              <Label htmlFor="search">Search</Label>
              <Input
                id="search"
                placeholder="Student, course, faculty..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="border-border/50 focus:border-primary"
              />
            </div>
            <div className="space-y-2">
              <Label>Branch</Label>
              <Select value={filters.branch} onValueChange={(value) => handleFilter('branch', value)}>
                <SelectTrigger className="border-border/50 focus:border-primary">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Branches</SelectItem>
                  <SelectItem value="cse">CSE</SelectItem>
                  <SelectItem value="ece">ECE</SelectItem>
                  <SelectItem value="mech">MECH</SelectItem>
                  <SelectItem value="civil">CIVIL</SelectItem>
                  <SelectItem value="eee">EEE</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Academic Term</Label>
              <Select value={filters.academicYear} onValueChange={(value) => handleFilter('academicYear', value)}>
                <SelectTrigger className="border-border/50 focus:border-primary">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Academic Terms</SelectItem>
                  {[1,2,3,4,5,6,7,8].map(sem => (
                    <SelectItem key={sem} value={sem.toString()}>Term {sem}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Year</Label>
              <Select value={filters.year} onValueChange={(value) => handleFilter('year', value)}>
                <SelectTrigger className="border-border/50 focus:border-primary">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Years</SelectItem>
                  <SelectItem value="1">1st Year</SelectItem>
                  <SelectItem value="2">2nd Year</SelectItem>
                  <SelectItem value="3">3rd Year</SelectItem>
                  <SelectItem value="4">4th Year</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2 lg:col-span-1 flex items-end">
              <Button 
                variant="outline" 
                onClick={clearFilters}
                className="w-full border-border/50 hover:border-primary"
              >
                Clear Filters
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Key Metrics */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <Card className="shadow-soft border-0 bg-gradient-card hover:shadow-medium transition-all">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Grades</p>
                <p className="text-2xl font-bold text-foreground">{analytics.totalGrades.toLocaleString()}</p>
              </div>
              <div className="p-3 bg-primary/10 rounded-full">
                <BookOpen className="w-6 h-6 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="shadow-soft border-0 bg-gradient-card hover:shadow-medium transition-all">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Average Grade</p>
                <p className="text-2xl font-bold text-foreground">{analytics.avgGrade}</p>
              </div>
              <div className="p-3 bg-success/10 rounded-full">
                <Award className="w-6 h-6 text-success" />
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="shadow-soft border-0 bg-gradient-card hover:shadow-medium transition-all">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Pass Rate</p>
                <p className="text-2xl font-bold text-foreground">{analytics.passRate}%</p>
              </div>
              <div className="p-3 bg-info/10 rounded-full">
                {parseFloat(analytics.passRate) >= 70 ? (
                  <TrendingUp className="w-6 h-6 text-success" />
                ) : (
                  <TrendingDown className="w-6 h-6 text-destructive" />
                )}
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="shadow-soft border-0 bg-gradient-card hover:shadow-medium transition-all">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Active Students</p>
                <p className="text-2xl font-bold text-foreground">
                  {new Set(filteredData.map(g => g.student_id)).size}
                </p>
              </div>
              <div className="p-3 bg-warning/10 rounded-full">
                <Users className="w-6 h-6 text-warning" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Analytics Tabs */}
      <Tabs defaultValue="distribution" className="space-y-6">
        <TabsList className="grid w-full grid-cols-2 lg:grid-cols-5 bg-muted/50">
          <TabsTrigger value="distribution" className="flex items-center gap-2">
            <PieChartIcon className="w-4 h-4" />
            Distribution
          </TabsTrigger>
          <TabsTrigger value="performance" className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4" />
            Performance
          </TabsTrigger>
          <TabsTrigger value="trends" className="flex items-center gap-2">
            <Activity className="w-4 h-4" />
            Trends
          </TabsTrigger>
          <TabsTrigger value="courses" className="flex items-center gap-2">
            <BookOpen className="w-4 h-4" />
            Courses
          </TabsTrigger>
          <TabsTrigger value="faculty" className="flex items-center gap-2">
            <Users className="w-4 h-4" />
            Faculty
          </TabsTrigger>
        </TabsList>

        {/* Grade Distribution */}
        <TabsContent value="distribution" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="shadow-soft border-0 bg-gradient-card">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  Grade Distribution
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={() => exportToCSV(analytics.gradeDistribution, 'grade-distribution')}
                  >
                    <Download className="w-4 h-4" />
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={analytics.gradeDistribution}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ grade, percentage }) => `${grade}: ${percentage}%`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="count"
                    >
                      {analytics.gradeDistribution.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="shadow-soft border-0 bg-gradient-card">
              <CardHeader>
                <CardTitle>Grade Distribution (Bar Chart)</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={analytics.gradeDistribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="grade" stroke="hsl(var(--muted-foreground))" />
                    <YAxis stroke="hsl(var(--muted-foreground))" />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: 'hsl(var(--card))', 
                        border: '1px solid hsl(var(--border))',
                        borderRadius: 'var(--radius)'
                      }} 
                    />
                    <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Branch Performance */}
        <TabsContent value="performance" className="space-y-6">
          <Card className="shadow-soft border-0 bg-gradient-card">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                Branch Performance Comparison
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => exportToCSV(analytics.branchPerformance, 'branch-performance')}
                >
                  <Download className="w-4 h-4" />
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={400}>
                <BarChart data={analytics.branchPerformance}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="branch" stroke="hsl(var(--muted-foreground))" />
                  <YAxis stroke="hsl(var(--muted-foreground))" />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))', 
                      border: '1px solid hsl(var(--border))',
                      borderRadius: 'var(--radius)'
                    }} 
                  />
                  <Legend />
                  <Bar dataKey="avgGrade" fill="hsl(var(--primary))" name="Average Grade" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="passRate" fill="hsl(var(--chart-2))" name="Pass Rate %" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Academic Year Trends */}
        <TabsContent value="trends" className="space-y-6">
          <Card className="shadow-soft border-0 bg-gradient-card">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                Academic Year Performance Trends
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => exportToCSV(analytics.yearTrends, 'year-trends')}
                >
                  <Download className="w-4 h-4" />
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={400}>
                <LineChart data={analytics.yearTrends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="year" stroke="hsl(var(--muted-foreground))" />
                  <YAxis stroke="hsl(var(--muted-foreground))" />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))', 
                      border: '1px solid hsl(var(--border))',
                      borderRadius: 'var(--radius)'
                    }} 
                  />
                  <Legend />
                  <Line 
                    type="monotone" 
                    dataKey="avgGrade" 
                    stroke="hsl(var(--primary))" 
                    strokeWidth={3}
                    name="Average Grade"
                    dot={{ fill: 'hsl(var(--primary))', strokeWidth: 2, r: 6 }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="passRate" 
                    stroke="hsl(var(--chart-2))" 
                    strokeWidth={3}
                    name="Pass Rate %"
                    dot={{ fill: 'hsl(var(--chart-2))', strokeWidth: 2, r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Course Performance */}
        <TabsContent value="courses" className="space-y-6">
          <Card className="shadow-soft border-0 bg-gradient-card">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                Top Course Performance
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => exportToCSV(analytics.coursePerformance, 'course-performance')}
                >
                  <Download className="w-4 h-4" />
                </Button>
              </CardTitle>
              <CardDescription>Courses ranked by average grade performance</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {analytics.coursePerformance.slice(0, 10).map((course, index) => (
                  <div key={course.course} className="flex items-center justify-between p-4 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors">
                    <div className="flex-1">
                      <div className="flex items-center gap-3">
                        <Badge variant={index < 3 ? "default" : "secondary"} className="text-xs">
                          #{index + 1}
                        </Badge>
                        <span className="font-medium" title={course.fullCourse}>{course.course}</span>
                      </div>
                      <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                        <span>{course.totalStudents} students</span>
                        <span>{course.passRate}% pass rate</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold text-primary">{course.avgGrade}</div>
                      <div className="text-xs text-muted-foreground">avg grade</div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Faculty Performance */}
        <TabsContent value="faculty" className="space-y-6">
          <Card className="shadow-soft border-0 bg-gradient-card">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                Faculty Performance Analysis
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => exportToCSV(analytics.facultyPerformance, 'faculty-performance')}
                >
                  <Download className="w-4 h-4" />
                </Button>
              </CardTitle>
              <CardDescription>Faculty ranked by average grade awarded</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {analytics.facultyPerformance.slice(0, 10).map((faculty, index) => (
                  <div key={faculty.faculty} className="flex items-center justify-between p-4 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors">
                    <div className="flex-1">
                      <div className="flex items-center gap-3">
                        <Badge variant={index < 3 ? "default" : "secondary"} className="text-xs">
                          #{index + 1}
                        </Badge>
                        <span className="font-medium">{faculty.faculty}</span>
                      </div>
                      <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                        <span>{faculty.totalStudents} students graded</span>
                        <span>{faculty.coursesHandled} courses handled</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold text-primary">{faculty.avgGrade}</div>
                      <div className="text-xs text-muted-foreground">avg grade</div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      </div>
    </AppLayout>
  );
};

export default GradeAnalytics;