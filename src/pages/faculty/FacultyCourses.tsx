import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { BookOpen, Users, Calendar, FileCheck, ClipboardList, Eye, MessageSquare } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';

interface Course {
  id: string;
  course_code: string;
  course_name: string;
  credits: number;
  branch: string;
  semester: number[];
  
  enrollment_count?: number;
}

const FacultyCourses = () => {
  const { userProfile } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalStudents: 0,
    classesThisWeek: 12,
    attendanceRate: 87
  });

  useEffect(() => {
    if (userProfile?.id) {
      fetchMyCourses();
    }
  }, [userProfile?.id]);

  const fetchMyCourses = async () => {
    try {
      const { data: coursesData, error } = await supabase
        .from('courses')
        .select(`
          id,
          course_code,
          course_name,
          credits,
          branch,
          semester,
        `)
        .eq('faculty_id', userProfile?.id)
        .eq('is_active', true)
        .order('course_code');

      if (error) throw error;

      // Get enrollment counts for each course
      const coursesWithEnrollment = await Promise.all(
        (coursesData || []).map(async (course) => {
          const { count } = await supabase
            .from('course_registrations')
            .select('*', { count: 'exact', head: true })
            .eq('course_id', (course as any).id)
            .eq('status', 'admin_approved');

          return {
            ...(course as any),
            enrollment_count: count || 0
          };
        })
      );

      setCourses(coursesWithEnrollment);

      // Calculate total students
      const totalStudents = coursesWithEnrollment.reduce(
        (sum, course) => sum + (course.enrollment_count || 0), 
        0
      );
      setStats(prev => ({ ...prev, totalStudents }));

    } catch (error) {
      console.error('Error fetching courses:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch your courses',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const getBranchBadgeColor = (branch: string) => {
    const colors: { [key: string]: string } = {
      'cs': 'bg-blue-100 text-blue-800',
      'ece': 'bg-green-100 text-green-800',
      'ee': 'bg-yellow-100 text-yellow-800',
      'me': 'bg-purple-100 text-purple-800',
      'ce': 'bg-red-100 text-red-800',
      'it': 'bg-indigo-100 text-indigo-800',
      'bt': 'bg-pink-100 text-pink-800',
      'ch': 'bg-cyan-100 text-cyan-800'
    };
    return colors[branch] || 'bg-gray-100 text-gray-800';
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">My Courses</h1>
          <p className="text-muted-foreground">
            Manage courses you are teaching this semester
          </p>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Courses</CardTitle>
              <BookOpen className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{courses.length}</div>
              <p className="text-xs text-muted-foreground">This semester</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Students</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalStudents}</div>
              <p className="text-xs text-muted-foreground">Across all courses</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Classes This Week</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.classesThisWeek}</div>
              <p className="text-xs text-muted-foreground">Scheduled</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Attendance Rate</CardTitle>
              <ClipboardList className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.attendanceRate}%</div>
              <p className="text-xs text-muted-foreground">Average across courses</p>
            </CardContent>
          </Card>
        </div>

        {/* My Courses List */}
        <Card>
          <CardHeader>
            <CardTitle>Your Assigned Courses</CardTitle>
            <CardDescription>
              Courses you are currently teaching
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : courses.length > 0 ? (
              <div className="grid gap-4">
                {courses.map((course) => (
                  <Card key={course.id} className="hover:shadow-md transition-shadow">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <BookOpen className="h-5 w-5 text-primary" />
                          <div>
                            <CardTitle className="text-lg">
                              {course.course_code} - {course.course_name}
                            </CardTitle>
                            <CardDescription>
                              {course.credits} Credits • {course.enrollment_count || 0} Enrolled
                            </CardDescription>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Badge className={getBranchBadgeColor(course.branch)}>
                            {course.branch?.toUpperCase()}
                          </Badge>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-4 text-sm text-muted-foreground">
                          <span>Semesters: {Array.isArray(course.semester) ? course.semester.join(', ') : course.semester}</span>
                          <span>Enrolled: {course.enrollment_count || 0}</span>
                        </div>
                        <div className="flex space-x-2">
                          <Button variant="outline" size="sm">
                            <Eye className="h-4 w-4 mr-1" />
                            View Students
                          </Button>
                          <Button variant="outline" size="sm">
                            <ClipboardList className="h-4 w-4 mr-1" />
                            Attendance
                          </Button>
                          <Button variant="outline" size="sm">
                            <FileCheck className="h-4 w-4 mr-1" />
                            Grades
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <BookOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Courses Assigned</h3>
                <p className="text-muted-foreground mb-4">
                  You don't have any courses assigned yet. Contact the admin to get courses assigned.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>
              Common tasks for course management
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Button variant="outline" className="justify-start">
                <ClipboardList className="h-4 w-4 mr-2" />
                Mark Today's Attendance
              </Button>
              <Button variant="outline" className="justify-start">
                <FileCheck className="h-4 w-4 mr-2" />
                Review Pending Approvals
              </Button>
              <Button variant="outline" className="justify-start">
                <Users className="h-4 w-4 mr-2" />
                Manage Students
              </Button>
              <Button variant="outline" className="justify-start">
                <MessageSquare className="h-4 w-4 mr-2" />
                Course Announcements
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
};

export default FacultyCourses;