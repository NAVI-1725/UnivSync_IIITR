import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { 
  Users, 
  BookOpen, 
  Search, 
  Filter,
  MoreHorizontal,
  Mail,
  Phone,
  GraduationCap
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
import { toast } from '@/hooks/use-toast';

interface FacultyMember {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  branch: string;
  role: string;
  is_active: boolean;
  course_count: number;
  assigned_courses: string[];
}

export default function HodFaculty() {
  const { userProfile } = useAuth();
  const [faculty, setFaculty] = useState<FacultyMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchFacultyData();
  }, [userProfile]);

  const fetchFacultyData = async () => {
    if (!userProfile?.branch) return;

    try {
      setLoading(true);
      
      // Fetch faculty in the same branch as HOD
      const { data: facultyData, error: facultyError } = await supabase
        .from('profiles')
        .select('*')
        .eq('branch', userProfile.branch)
        .in('role', ['faculty', 'hod'])
        .eq('is_active', true);

      if (facultyError) throw facultyError;

      // For each faculty, get their course assignments
      const facultyWithCourses = await Promise.all(
        facultyData.map(async (faculty) => {
          const { data: assignments } = await supabase
            .from('course_faculty_assignments')
            .select(`
              course_id,
              courses(course_name, course_code)
            `)
            .eq('faculty_id', faculty.id)
            .eq('is_active', true);

          const courseCount = assignments?.length || 0;
          const assignedCourses = assignments?.map(a => 
            `${a.courses.course_code} - ${a.courses.course_name}`
          ) || [];

          return {
            ...faculty,
            course_count: courseCount,
            assigned_courses: assignedCourses
          };
        })
      );

      setFaculty(facultyWithCourses);
    } catch (error: any) {
      console.error('Error fetching faculty:', error);
      toast({
        title: "Error",
        description: "Failed to load faculty data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const filteredFaculty = faculty.filter(member =>
    member.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    member.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'hod':
        return 'bg-purple-100 text-purple-800';
      case 'faculty':
        return 'bg-blue-100 text-blue-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getWorkloadColor = (courseCount: number) => {
    if (courseCount >= 4) return 'bg-red-100 text-red-800';
    if (courseCount >= 2) return 'bg-yellow-100 text-yellow-800';
    return 'bg-green-100 text-green-800';
  };

  const getWorkloadLabel = (courseCount: number) => {
    if (courseCount >= 4) return 'Heavy';
    if (courseCount >= 2) return 'Moderate';
    return 'Light';
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="p-6">
          <div className="text-center">Loading faculty data...</div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Faculty Management</h1>
            <p className="text-muted-foreground">
              Manage faculty in {userProfile?.branch} department
            </p>
          </div>
          <Button>
            <Users className="w-4 h-4 mr-2" />
            Add Faculty
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center">
                <Users className="h-4 w-4 text-muted-foreground" />
                <div className="ml-2">
                  <p className="text-2xl font-bold">{faculty.length}</p>
                  <p className="text-xs text-muted-foreground">Total Faculty</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center">
                <BookOpen className="h-4 w-4 text-muted-foreground" />
                <div className="ml-2">
                  <p className="text-2xl font-bold">
                    {faculty.reduce((sum, f) => sum + f.course_count, 0)}
                  </p>
                  <p className="text-xs text-muted-foreground">Total Courses</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center">
                <GraduationCap className="h-4 w-4 text-muted-foreground" />
                <div className="ml-2">
                  <p className="text-2xl font-bold">
                    {faculty.filter(f => f.course_count >= 4).length}
                  </p>
                  <p className="text-xs text-muted-foreground">Heavy Workload</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center">
                <Users className="h-4 w-4 text-muted-foreground" />
                <div className="ml-2">
                  <p className="text-2xl font-bold">
                    {faculty.filter(f => f.role === 'faculty').length}
                  </p>
                  <p className="text-xs text-muted-foreground">Active Faculty</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Search and Filter */}
        <Card>
          <CardHeader>
            <div className="flex items-center space-x-2">
              <Search className="h-4 w-4" />
              <Input
                placeholder="Search faculty by name or email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="max-w-sm"
              />
              <Button variant="outline" size="sm">
                <Filter className="h-4 w-4 mr-2" />
                Filter
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Faculty</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Workload</TableHead>
                  <TableHead>Assigned Courses</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredFaculty.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell>
                      <div>
                        <div className="font-medium">{member.full_name}</div>
                        <div className="text-sm text-muted-foreground">{member.email}</div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={getRoleColor(member.role)}>
                        {member.role.toUpperCase()}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <div className="flex items-center text-sm">
                          <Mail className="h-3 w-3 mr-1" />
                          {member.email}
                        </div>
                        {member.phone && (
                          <div className="flex items-center text-sm">
                            <Phone className="h-3 w-3 mr-1" />
                            {member.phone}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <Badge className={getWorkloadColor(member.course_count)}>
                          {getWorkloadLabel(member.course_count)}
                        </Badge>
                        <div className="text-sm text-muted-foreground">
                          {member.course_count} courses
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        {member.assigned_courses.slice(0, 2).map((course, index) => (
                          <div key={index} className="text-sm truncate max-w-xs">
                            {course}
                          </div>
                        ))}
                        {member.assigned_courses.length > 2 && (
                          <div className="text-sm text-muted-foreground">
                            +{member.assigned_courses.length - 2} more
                          </div>
                        )}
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
                          <DropdownMenuItem>Assign Course</DropdownMenuItem>
                          <DropdownMenuItem>Send Message</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {filteredFaculty.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                No faculty members found.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}