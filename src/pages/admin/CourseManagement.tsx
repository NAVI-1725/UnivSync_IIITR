import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import { Plus, Search, Edit, Trash2, BookOpen, Users, CheckCircle, XCircle } from 'lucide-react';

interface Course {
  id: string;
  course_code: string;
  course_name: string;
  credits: number;
  branch: 'cs' | 'ece' | 'ee' | 'me' | 'ce' | 'it' | 'bt' | 'ch' | null;
  target_years: number[];
  faculty_id: string | null;
  is_active: boolean;
  created_at: string;
  course_type: string;
  profiles?: {
    full_name: string;
    user_id_custom: string;
  } | {
    full_name: string;
    user_id_custom: string;
  }[] | null;
}

interface Faculty {
  id: string;
  full_name: string;
  user_id_custom: string;
}

const CourseManagement = () => {
  const { user } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [faculty, setFaculty] = useState<Faculty[]>([]);
  const [loading, setLoading] = useState(true);
  const [createLoading, setCreateLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [branchFilter, setBranchFilter] = useState('all');
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);

  const [newCourse, setNewCourse] = useState({
    course_code: '',
    course_name: '',
    credits: 3,
    branch: '' as 'cs' | 'ece' | 'ee' | 'me' | 'ce' | 'it' | 'bt' | 'ch' | 'all' | '',
    targetYears: [] as number[],
    selectedFaculty: [] as string[],
    courseType: 'branch' as 'branch' | 'free_elective' | 'liberal_arts'
  });

  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});

  const branchOptions = [
    { value: 'cs', label: 'Computer Science' },
    { value: 'ece', label: 'Electronics & Communication' },
    { value: 'ee', label: 'Electrical Engineering' },
    { value: 'me', label: 'Mechanical Engineering' },
    { value: 'ce', label: 'Civil Engineering' },
    { value: 'it', label: 'Information Technology' },
    { value: 'bt', label: 'Biotechnology' },
    { value: 'ch', label: 'Chemical Engineering' }
  ];

  useEffect(() => {
    fetchCourses();
    fetchFaculty();
  }, []);

  const fetchCourses = async () => {
    try {
      const { data, error } = await supabase
        .from('courses')
        .select(`
          *,
          profiles (
            full_name,
            user_id_custom
          )
        `)
        .order('course_code');

      if (error) throw error;
      setCourses((data as any) || []);
    } catch (error) {
      console.error('Error fetching courses:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch courses',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchFaculty = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, user_id_custom')
        .in('role', ['faculty', 'hod'])
        .eq('is_active', true)
        .order('full_name');

      if (error) throw error;
      setFaculty(data || []);
    } catch (error) {
      console.error('Error fetching faculty:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch faculty list',
        variant: 'destructive'
      });
    }
  };

  const validateCourseForm = () => {
    const errors: Record<string, string> = {};

    if (!newCourse.course_code.trim()) {
      errors.course_code = 'Course code is required';
    } else if (!/^[A-Z]{2,4}\d{3,4}$/.test(newCourse.course_code.trim())) {
      errors.course_code = 'Course code must be in format like CS101, MATH201';
    }

    if (!newCourse.course_name.trim()) {
      errors.course_name = 'Course name is required';
    }

    if (!newCourse.branch) {
      errors.branch = 'Please select a branch';
    }

    if (newCourse.targetYears.length === 0) {
      errors.targetYears = 'Please select at least one target year';
    }

    if (newCourse.credits < 1 || newCourse.credits > 6) {
      errors.credits = 'Credits must be between 1 and 6';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const checkCourseCodeUniqueness = async (courseCode: string, branches: any[]) => {
    try {
      const { data, error } = await supabase
        .from('courses')
        .select('course_code, branch')
        .eq('course_code', courseCode.trim())
        .in('branch', branches as any)
        .eq('is_active', true);

      if (error) throw error;

      return data && data.length > 0;
    } catch (error) {
      console.error('Error checking course code uniqueness:', error);
      return false;
    }
  };

  const handleYearChange = (year: number, checked: boolean) => {
    setNewCourse(prev => ({
      ...prev,
      targetYears: checked 
        ? [...prev.targetYears, year].sort()
        : prev.targetYears.filter(y => y !== year)
    }));
  };

  const handleFacultyChange = (facultyId: string, checked: boolean) => {
    setNewCourse(prev => ({
      ...prev,
      selectedFaculty: checked 
        ? [...prev.selectedFaculty, facultyId]
        : prev.selectedFaculty.filter(id => id !== facultyId)
    }));
  };

  const createCourse = async () => {
    if (!validateCourseForm()) {
      toast({
        title: 'Validation Error',
        description: 'Please fix the errors in the form',
        variant: 'destructive'
      });
      return;
    }

    try {
      setCreateLoading(true);

      // Handle "All Branches" selection
      const branches = newCourse.branch === 'all' 
        ? branchOptions.map(b => b.value) 
        : [newCourse.branch];

      // Check for course code uniqueness
      const isDuplicate = await checkCourseCodeUniqueness(newCourse.course_code, branches as any);
      if (isDuplicate) {
        toast({
          title: 'Duplicate Course Code',
          description: 'A course with this code already exists for the selected branch(es)',
          variant: 'destructive'
        });
        return;
      }

      const coursesCreated = [];
      
      for (const branch of branches) {
        const courseData = {
          course_code: newCourse.course_code.trim().toUpperCase(),
          course_name: newCourse.course_name.trim(),
          credits: newCourse.credits,
          branch: branch as 'cs' | 'ece' | 'ee' | 'me' | 'ce' | 'it' | 'bt' | 'ch',
          target_years: newCourse.targetYears,
          faculty_id: newCourse.selectedFaculty.length > 0 ? newCourse.selectedFaculty[0] : null,
          course_type: newCourse.courseType,
          status: 'active',
          is_active: true,
          is_published: true,
          created_by: user?.id
        };

        const { data, error } = await supabase
          .from('courses')
          .insert(courseData)
          .select()
          .single();

        if (error) throw error;
        coursesCreated.push(data);

        // Create course faculty assignments for multiple faculty
        if (newCourse.selectedFaculty.length > 0) {
          const assignments = newCourse.selectedFaculty.map(facultyId => ({
            course_id: data.id,
            faculty_id: facultyId,
            role: 'instructor',
            assigned_by: user?.id
          }));

          const { error: assignmentError } = await supabase
            .from('course_faculty_assignments')
            .insert(assignments);

          if (assignmentError) {
            console.warn('Some faculty assignments failed:', assignmentError);
          }
        }
      }

      // Send notifications to assigned faculty
      if (newCourse.selectedFaculty.length > 0 && coursesCreated.length > 0) {
        try {
          await supabase.functions.invoke('send-course-assignment-notification', {
            body: {
              facultyIds: newCourse.selectedFaculty,
              courseCode: newCourse.course_code,
              courseName: newCourse.course_name,
              targetYears: newCourse.targetYears,
              branches: branches,
              messageType: 'course_created'
            }
          });
        } catch (notificationError) {
          console.warn('Failed to send notifications:', notificationError);
        }
      }

      toast({
        title: 'Success',
        description: `Course(s) created successfully${branches.length > 1 ? ` for ${branches.length} branches` : ''}. Faculty have been notified.`,
      });

      setIsCreateDialogOpen(false);
      resetForm();
      fetchCourses();
    } catch (error) {
      console.error('Error creating course:', error);
      toast({
        title: 'Error',
        description: 'Failed to create course. Please check for duplicate course codes.',
        variant: 'destructive'
      });
    } finally {
      setCreateLoading(false);
    }
  };

  const toggleCourseStatus = async (courseId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('courses')
        .update({ is_active: !currentStatus })
        .eq('id', courseId);

      if (error) throw error;

      toast({
        title: 'Success',
        description: `Course ${!currentStatus ? 'activated' : 'deactivated'} successfully`,
      });

      fetchCourses();
    } catch (error) {
      console.error('Error updating course:', error);
      toast({
        title: 'Error',
        description: 'Failed to update course status',
        variant: 'destructive'
      });
    }
  };

  const resetForm = () => {
    setNewCourse({
      course_code: '',
      course_name: '',
      credits: 3,
      branch: '',
      targetYears: [],
      selectedFaculty: [],
      courseType: 'branch'
    });
    setValidationErrors({});
  };

  const filteredCourses = courses.filter(course => {
    const matchesSearch = course.course_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         course.course_code.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesBranch = branchFilter === 'all' || course.branch === branchFilter;
    return matchesSearch && matchesBranch;
  });

  const getBranchBadgeColor = (branch: string) => {
    const colors: { [key: string]: string } = {
      'cs': 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300',
      'ece': 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
      'ee': 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
      'me': 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300',
      'ce': 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
      'it': 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-300',
      'bt': 'bg-pink-100 text-pink-800 dark:bg-pink-900 dark:text-pink-300',
      'ch': 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-300'
    };
    return colors[branch] || 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300';
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Course Management</h1>
            <p className="text-muted-foreground">Create and manage academic courses</p>
          </div>
          
          <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Add Course
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Create New Course</DialogTitle>
                <DialogDescription>
                  Add a new course to the curriculum with faculty assignments
                </DialogDescription>
              </DialogHeader>
              
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="course_code">Course Code *</Label>
                    <Input
                      id="course_code"
                      value={newCourse.course_code}
                      onChange={(e) => setNewCourse(prev => ({ ...prev, course_code: e.target.value.toUpperCase() }))}
                      placeholder="e.g., CS101, MATH201"
                      className={validationErrors.course_code ? 'border-red-500' : ''}
                    />
                    {validationErrors.course_code && (
                      <p className="text-sm text-red-500">{validationErrors.course_code}</p>
                    )}
                  </div>
                  
                  <div className="grid gap-2">
                    <Label htmlFor="credits">Credits *</Label>
                    <Input
                      id="credits"
                      type="number"
                      value={newCourse.credits}
                      onChange={(e) => setNewCourse(prev => ({ ...prev, credits: parseInt(e.target.value) || 1 }))}
                      min="1"
                      max="6"
                      className={validationErrors.credits ? 'border-red-500' : ''}
                    />
                    {validationErrors.credits && (
                      <p className="text-sm text-red-500">{validationErrors.credits}</p>
                    )}
                  </div>
                </div>
                
                <div className="grid gap-2">
                  <Label htmlFor="course_name">Course Name *</Label>
                  <Input
                    id="course_name"
                    value={newCourse.course_name}
                    onChange={(e) => setNewCourse(prev => ({ ...prev, course_name: e.target.value }))}
                    placeholder="e.g., Introduction to Programming"
                    className={validationErrors.course_name ? 'border-red-500' : ''}
                  />
                  {validationErrors.course_name && (
                    <p className="text-sm text-red-500">{validationErrors.course_name}</p>
                  )}
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="branch">Branch *</Label>
                    <Select 
                      value={newCourse.branch} 
                      onValueChange={(value) => setNewCourse(prev => ({ ...prev, branch: value as any }))}
                    >
                      <SelectTrigger className={validationErrors.branch ? 'border-red-500' : ''}>
                        <SelectValue placeholder="Select branch" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Branches</SelectItem>
                        {branchOptions.map((branch) => (
                          <SelectItem key={branch.value} value={branch.value}>
                            {branch.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {validationErrors.branch && (
                      <p className="text-sm text-red-500">{validationErrors.branch}</p>
                    )}
                  </div>
                  
                  <div className="grid gap-2">
                    <Label htmlFor="courseType">Course Type</Label>
                    <Select value={newCourse.courseType} onValueChange={(value) => setNewCourse(prev => ({ ...prev, courseType: value as any }))}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select course type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="branch">Branch Core</SelectItem>
                        <SelectItem value="free_elective">Free Elective</SelectItem>
                        <SelectItem value="liberal_arts">Liberal Arts</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                
                <div className="grid gap-2">
                  <Label>Target Years *</Label>
                  <div className="grid grid-cols-4 gap-2">
                    {[1, 2, 3, 4].map((year) => (
                      <div key={year} className="flex items-center space-x-2">
                        <Checkbox
                          id={`year-${year}`}
                          checked={newCourse.targetYears.includes(year)}
                          onCheckedChange={(checked) => handleYearChange(year, checked as boolean)}
                        />
                        <Label htmlFor={`year-${year}`} className="text-sm">Year {year}</Label>
                      </div>
                    ))}
                  </div>
                  {validationErrors.targetYears && (
                    <p className="text-sm text-red-500">{validationErrors.targetYears}</p>
                  )}
                </div>
                
                <div className="grid gap-2">
                  <Label>Assigned Faculty</Label>
                  <div className="max-h-32 overflow-y-auto border rounded-md p-2 space-y-2">
                    {faculty.map((f) => (
                      <div key={f.id} className="flex items-center space-x-2">
                        <Checkbox
                          id={`faculty-${f.id}`}
                          checked={newCourse.selectedFaculty.includes(f.id)}
                          onCheckedChange={(checked) => handleFacultyChange(f.id, checked as boolean)}
                        />
                        <Label htmlFor={`faculty-${f.id}`} className="text-sm">
                          {f.full_name} ({f.user_id_custom})
                        </Label>
                      </div>
                    ))}
                    {faculty.length === 0 && (
                      <p className="text-sm text-muted-foreground">No faculty members available</p>
                    )}
                  </div>
                  {newCourse.selectedFaculty.length > 0 && (
                    <div className="text-sm text-muted-foreground">
                      {newCourse.selectedFaculty.length} faculty member(s) selected
                    </div>
                  )}
                </div>
              </div>
              
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => {
                  setIsCreateDialogOpen(false);
                  resetForm();
                }}>
                  Cancel
                </Button>
                <Button 
                  onClick={createCourse}
                  disabled={createLoading}
                >
                  {createLoading ? 'Creating...' : 'Create Course'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Filters */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Filters & Search</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-2 top-1/2 h-4 w-4 transform -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search courses..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-8"
                  />
                </div>
              </div>
              <Select value={branchFilter} onValueChange={setBranchFilter}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Filter by branch" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Branches</SelectItem>
                  {branchOptions.map((branch) => (
                    <SelectItem key={branch.value} value={branch.value}>
                      {branch.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Courses Table */}
        <Card>
          <CardHeader>
            <CardTitle>Courses ({filteredCourses.length})</CardTitle>
            <CardDescription>
              Manage all academic courses
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Course</TableHead>
                    <TableHead>Branch</TableHead>
                    <TableHead>Target Years</TableHead>
                    <TableHead>Credits</TableHead>
                    <TableHead>Faculty</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCourses.map((course) => (
                    <TableRow key={course.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">{course.course_code}</div>
                          <div className="text-sm text-muted-foreground">
                            {course.course_name}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {course.branch && (
                          <Badge className={getBranchBadgeColor(course.branch)}>
                            {course.branch.toUpperCase()}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {course.target_years?.map((year) => (
                            <Badge key={year} variant="outline" className="text-xs">
                              Y{year}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>{course.credits}</TableCell>
                       <TableCell>
                         {course.profiles && !Array.isArray(course.profiles) ? (
                           <div className="text-sm">
                             <div className="font-medium">{course.profiles.full_name}</div>
                             <div className="text-muted-foreground">{course.profiles.user_id_custom}</div>
                           </div>
                         ) : (
                           <span className="text-muted-foreground">Not assigned</span>
                         )}
                       </TableCell>
                      <TableCell>
                        <Badge variant="secondary">
                          {course.course_type || 'branch'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {course.is_active ? (
                          <Badge variant="default" className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300">
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Active
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300">
                            <XCircle className="h-3 w-3 mr-1" />
                            Inactive
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => toggleCourseStatus(course.id, course.is_active)}
                          >
                            {course.is_active ? 'Deactivate' : 'Activate'}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filteredCourses.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8">
                        <div className="flex flex-col items-center gap-2">
                          <BookOpen className="h-8 w-8 text-muted-foreground" />
                          <p className="text-muted-foreground">No courses found</p>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
};

export default CourseManagement;