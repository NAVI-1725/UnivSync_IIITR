import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { 
  BookOpen, 
  Search, 
  Filter,
  MoreHorizontal,
  Users,
  Calendar,
  CheckCircle,
  XCircle,
  Clock,
  Loader2
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import { toast } from '@/hooks/use-toast';

interface Course {
  id: string;
  course_code: string;
  course_name: string;
  credits: number;
  branch: string;
  target_years: number[];
  status: string;
  is_published: boolean;
  assigned_faculty: string[];
  faculty_names: string[];
  enrollment_count: number;
  max_enrollment: number;
}

interface CourseProposal {
  id: string;
  course_id: string;
  session_id: string;
  status: string;
  proposed_by: string;
  proposer_name: string;
  fa_approved_by: string | null;
  fa_approved_at: string | null;
  created_at: string;
  course: {
    course_code: string;
    course_name: string;
    credits: number;
  } | null;
  max_enrollment: number | null;
}

export default function HodCourses() {
  const { userProfile } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [proposals, setProposals] = useState<CourseProposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('published');

  useEffect(() => {
    if (userProfile?.branch) {
      fetchCourseData();
    }
  }, [userProfile]);

  const fetchCourseData = async () => {
    if (!userProfile?.branch) return;

    try {
      setLoading(true);
      
      // Fetch published courses for the branch
      const { data: coursesData, error: coursesError } = await supabase
        .from('courses')
        .select('*')
        .eq('branch', userProfile.branch)
        .eq('is_published', true)
        .eq('is_active', true);

      if (coursesError) throw coursesError;

      // For each course, get faculty assignments and enrollment
      const processedCourses = await Promise.all(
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

          const facultyNames = facultyAssignments?.map(fa => (fa.profiles as any)?.full_name).filter(Boolean) || [];
          const facultyIds = facultyAssignments?.map(fa => fa.faculty_id) || [];

          return {
            ...course,
            target_years: course.target_years || [],
            assigned_faculty: facultyIds,
            faculty_names: facultyNames,
            enrollment_count: enrollments?.length || 0,
            max_enrollment: 50 // Default value
          };
        })
      );

      setCourses(processedCourses);

      // Fetch course proposals
      const { data: proposalsData, error: proposalsError } = await supabase
        .from('session_course_proposals')
        .select(`
          *,
          courses!session_course_proposals_course_id_fkey(course_code, course_name, credits),
          profiles!session_course_proposals_proposed_by_fkey(full_name)
        `)
        .order('created_at', { ascending: false });

      if (proposalsError) throw proposalsError;

      // Filter proposals by branch through course relationship
      const branchFilteredProposals = [];
      for (const proposal of proposalsData || []) {
        if (proposal.courses) {
          const { data: courseDetails } = await supabase
            .from('courses')
            .select('branch')
            .eq('id', proposal.course_id)
            .single();
          
          if (courseDetails?.branch === userProfile.branch) {
            branchFilteredProposals.push({
              ...proposal,
              proposer_name: (proposal.profiles as any)?.full_name || 'Unknown',
              course: proposal.courses
            });
          }
        }
      }

      setProposals(branchFilteredProposals);
    } catch (error: any) {
      console.error('Error fetching course data:', error);
      toast({
        title: "Error",
        description: "Failed to load course data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCourseAction = async (proposalId: string, action: 'approve' | 'reject') => {
    try {
      const { error } = await supabase
        .from('session_course_proposals')
        .update({
          status: action === 'approve' ? 'hod_approved' : 'rejected',
          fa_approved_by: action === 'approve' ? userProfile?.id : null,
          fa_approved_at: action === 'approve' ? new Date().toISOString() : null
        })
        .eq('id', proposalId);

      if (error) throw error;

      toast({
        title: "Success",
        description: `Course proposal ${action}d successfully`,
      });

      fetchCourseData();
    } catch (error: any) {
      console.error('Error updating proposal:', error);
      toast({
        title: "Error",
        description: `Failed to ${action} proposal`,
        variant: "destructive",
      });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'published':
        return 'bg-green-100 text-green-800';
      case 'hod_approved':
        return 'bg-blue-100 text-blue-800';
      case 'fa_approved':
        return 'bg-yellow-100 text-yellow-800';
      case 'pending':
        return 'bg-orange-100 text-orange-800';
      case 'rejected':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'published':
      case 'hod_approved':
        return <CheckCircle className="h-4 w-4" />;
      case 'rejected':
        return <XCircle className="h-4 w-4" />;
      default:
        return <Clock className="h-4 w-4" />;
    }
  };

  const filteredCourses = courses.filter(course =>
    course.course_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    course.course_code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredProposals = proposals.filter(proposal =>
    proposal.course?.course_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    proposal.course?.course_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    proposal.proposer_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="flex items-center space-x-2">
            <Loader2 className="h-6 w-6 animate-spin" />
            <span>Loading course data...</span>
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
            <h1 className="text-2xl md:text-3xl font-bold">Course Management</h1>
            <p className="text-muted-foreground">
              Manage courses for {userProfile?.branch?.toUpperCase()} department
            </p>
          </div>
          <Button className="w-full sm:w-auto">
            <BookOpen className="w-4 h-4 mr-2" />
            Propose Course
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center">
                <BookOpen className="h-4 w-4 text-muted-foreground" />
                <div className="ml-2">
                  <p className="text-xl md:text-2xl font-bold">{courses.length}</p>
                  <p className="text-xs text-muted-foreground">Published Courses</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <div className="ml-2">
                  <p className="text-xl md:text-2xl font-bold">
                    {proposals.filter(p => p.status === 'pending').length}
                  </p>
                  <p className="text-xs text-muted-foreground">Pending Proposals</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center">
                <Users className="h-4 w-4 text-muted-foreground" />
                <div className="ml-2">
                  <p className="text-xl md:text-2xl font-bold">
                    {courses.reduce((sum, c) => sum + c.enrollment_count, 0)}
                  </p>
                  <p className="text-xs text-muted-foreground">Total Enrollment</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <div className="ml-2">
                  <p className="text-xl md:text-2xl font-bold">
                    {courses.reduce((sum, c) => sum + c.credits, 0)}
                  </p>
                  <p className="text-xs text-muted-foreground">Total Credits</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Search */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center space-y-2 sm:space-y-0 sm:space-x-2">
          <div className="flex items-center space-x-2 flex-1">
            <Search className="h-4 w-4" />
            <Input
              placeholder="Search courses..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="flex-1"
            />
          </div>
          <Button variant="outline" size="sm">
            <Filter className="h-4 w-4 mr-2" />
            Filter
          </Button>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="published">Published Courses</TabsTrigger>
            <TabsTrigger value="proposals">Course Proposals</TabsTrigger>
          </TabsList>

          <TabsContent value="published">
            <Card>
              <CardHeader>
                <CardTitle>Published Courses</CardTitle>
                <CardDescription>
                  Courses currently available for {userProfile?.branch?.toUpperCase()} department
                </CardDescription>
              </CardHeader>
              <CardContent>
                {filteredCourses.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No published courses found.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Course</TableHead>
                          <TableHead>Credits</TableHead>
                          <TableHead className="hidden md:table-cell">Faculty</TableHead>
                          <TableHead className="hidden sm:table-cell">Enrollment</TableHead>
                          <TableHead className="hidden lg:table-cell">Target Years</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredCourses.map((course) => (
                          <TableRow key={course.id}>
                            <TableCell>
                              <div>
                                <div className="font-medium">{course.course_code}</div>
                                <div className="text-sm text-muted-foreground">{course.course_name}</div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline">{course.credits}</Badge>
                            </TableCell>
                            <TableCell className="hidden md:table-cell">
                              <div className="space-y-1">
                                {course.faculty_names.slice(0, 2).map((name, index) => (
                                  <div key={index} className="text-sm">{name}</div>
                                ))}
                                {course.faculty_names.length > 2 && (
                                  <div className="text-sm text-muted-foreground">
                                    +{course.faculty_names.length - 2} more
                                  </div>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="hidden sm:table-cell">
                              <div className="text-sm">
                                {course.enrollment_count}/{course.max_enrollment}
                              </div>
                            </TableCell>
                            <TableCell className="hidden lg:table-cell">
                              <div className="flex flex-wrap gap-1">
                                {course.target_years.map((year) => (
                                  <Badge key={year} variant="secondary" className="text-xs">
                                    Year {year}
                                  </Badge>
                                ))}
                              </div>
                            </TableCell>
                            <TableCell className="text-right">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" className="h-8 w-8 p-0">
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem>View Details</DropdownMenuItem>
                                  <DropdownMenuItem>Edit Course</DropdownMenuItem>
                                  <DropdownMenuItem>View Enrollment</DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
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

          <TabsContent value="proposals">
            <Card>
              <CardHeader>
                <CardTitle>Course Proposals</CardTitle>
                <CardDescription>
                  Review and approve course proposals from faculty
                </CardDescription>
              </CardHeader>
              <CardContent>
                {filteredProposals.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No course proposals found.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Course</TableHead>
                          <TableHead className="hidden sm:table-cell">Proposed By</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="hidden md:table-cell">Max Enrollment</TableHead>
                          <TableHead className="hidden lg:table-cell">Date</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredProposals.map((proposal) => (
                          <TableRow key={proposal.id}>
                            <TableCell>
                              <div>
                                <div className="font-medium">{proposal.course?.course_code}</div>
                                <div className="text-sm text-muted-foreground">{proposal.course?.course_name}</div>
                              </div>
                            </TableCell>
                            <TableCell className="hidden sm:table-cell">{proposal.proposer_name}</TableCell>
                            <TableCell>
                              <div className="flex items-center space-x-2">
                                {getStatusIcon(proposal.status)}
                                <Badge className={getStatusColor(proposal.status)}>
                                  {proposal.status.replace('_', ' ').toUpperCase()}
                                </Badge>
                              </div>
                            </TableCell>
                            <TableCell className="hidden md:table-cell">{proposal.max_enrollment || 'Not set'}</TableCell>
                            <TableCell className="hidden lg:table-cell">
                              {new Date(proposal.created_at).toLocaleDateString()}
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex space-x-1">
                                {proposal.status === 'pending' && (
                                  <>
                                    <Button
                                      size="sm"
                                      onClick={() => handleCourseAction(proposal.id, 'approve')}
                                    >
                                      Approve
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => handleCourseAction(proposal.id, 'reject')}
                                    >
                                      Reject
                                    </Button>
                                  </>
                                )}
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" className="h-8 w-8 p-0">
                                      <MoreHorizontal className="h-4 w-4" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuItem>View Details</DropdownMenuItem>
                                    <DropdownMenuItem>Send Message</DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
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
        </Tabs>
      </div>
    </AppLayout>
  );
}