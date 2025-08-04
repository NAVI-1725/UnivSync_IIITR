import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { 
  Users, 
  Search, 
  Filter,
  MoreHorizontal,
  GraduationCap,
  DollarSign,
  MapPin,
  Calendar,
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from '@/hooks/use-toast';

interface Student {
  id: string;
  user_id_custom: string;
  full_name: string;
  email: string;
  phone: string | null;
  year: number | null;
  branch: string;
  is_active: boolean;
  academic_performance: {
    current_semester: number;
    gpa: number;
    credits_completed: number;
    attendance_percentage: number;
  };
  hostel_status: string;
  fee_status: string;
  room_allocation: {
    room_number: string;
    hostel_name: string;
  } | null;
}

export default function HodStudents() {
  const { userProfile } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  useEffect(() => {
    if (userProfile?.branch) {
      fetchStudentData();
    }
  }, [userProfile]);

  const fetchStudentData = async () => {
    if (!userProfile?.branch) return;

    try {
      setLoading(true);
      
      // Fetch students in the same branch as HOD
      const { data: studentsData, error: studentsError } = await supabase
        .from('profiles')
        .select('*')
        .eq('branch', userProfile.branch)
        .eq('role', 'student')
        .eq('is_active', true)
        .order('year', { ascending: true })
        .order('full_name', { ascending: true });

      if (studentsError) throw studentsError;

      // For each student, calculate academic performance and fee status
      const studentsWithDetails = await Promise.all(
        (studentsData || []).map(async (student) => {
          // Get grade information
          const { data: grades } = await supabase
            .from('grades')
            .select('grade_numeric, course_id')
            .eq('student_id', student.id)
            .eq('is_final', true);

          // Get attendance information
          const { data: attendanceRecords } = await supabase
            .from('attendance_records')
            .select('present')
            .eq('student_id', student.id);

          // Get fee status
          const { data: feeAssignments } = await supabase
            .from('student_fee_assignments')
            .select('status')
            .eq('student_id', student.id)
            .order('created_at', { ascending: false })
            .limit(1);

          // Get room allocation
          const { data: roomData } = await supabase
            .from('room_allocations')
            .select(`
              hostel_rooms!room_allocations_room_id_fkey(
                room_number,
                hostel_blocks!hostel_rooms_hostel_block_id_fkey(name)
              )
            `)
            .eq('student_id', student.id)
            .eq('status', 'active')
            .limit(1);

          // Calculate GPA
          const gpa = grades && grades.length > 0 
            ? grades.reduce((sum, g) => sum + g.grade_numeric, 0) / grades.length 
            : 0;

          // Calculate attendance percentage
          const attendancePercentage = attendanceRecords && attendanceRecords.length > 0
            ? (attendanceRecords.filter(r => r.present).length / attendanceRecords.length) * 100
            : 0;

          // Determine room allocation
          const roomAllocation = roomData && roomData.length > 0 && roomData[0].hostel_rooms
            ? {
                room_number: roomData[0].hostel_rooms.room_number,
                hostel_name: roomData[0].hostel_rooms.hostel_blocks?.name || 'Unknown'
              }
            : null;

          return {
            ...student,
            academic_performance: {
              current_semester: Math.min(8, Math.max(1, ((student.year || 2024) - 2020) * 2 + 1)),
              gpa: Math.round(gpa * 100) / 100,
              credits_completed: (grades?.length || 0) * 3, // Assuming 3 credits per course
              attendance_percentage: Math.round(attendancePercentage)
            },
            hostel_status: roomAllocation ? 'allocated' : 'not_allocated',
            fee_status: feeAssignments && feeAssignments.length > 0 ? feeAssignments[0].status : 'pending',
            room_allocation: roomAllocation
          };
        })
      );

      setStudents(studentsWithDetails);
    } catch (error: any) {
      console.error('Error fetching student data:', error);
      toast({
        title: "Error",
        description: "Failed to load student data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const filteredStudents = students.filter(student => {
    const matchesSearch = student.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         student.user_id_custom.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         student.email.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesYear = yearFilter === 'all' || (student.year?.toString() === yearFilter);
    
    const matchesStatus = statusFilter === 'all' || 
                         (statusFilter === 'active' && student.is_active) ||
                         (statusFilter === 'hostel' && student.hostel_status === 'allocated') ||
                         (statusFilter === 'fee_pending' && student.fee_status === 'pending');

    return matchesSearch && matchesYear && matchesStatus;
  });

  const getGPAColor = (gpa: number) => {
    if (gpa >= 8.5) return 'bg-green-100 text-green-800';
    if (gpa >= 7.0) return 'bg-yellow-100 text-yellow-800';
    if (gpa >= 5.5) return 'bg-orange-100 text-orange-800';
    return 'bg-red-100 text-red-800';
  };

  const getAttendanceColor = (percentage: number) => {
    if (percentage >= 85) return 'bg-green-100 text-green-800';
    if (percentage >= 75) return 'bg-yellow-100 text-yellow-800';
    return 'bg-red-100 text-red-800';
  };

  const getFeeStatusColor = (status: string) => {
    switch (status) {
      case 'paid':
        return 'bg-green-100 text-green-800';
      case 'partial':
        return 'bg-yellow-100 text-yellow-800';
      case 'overdue':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-orange-100 text-orange-800';
    }
  };

  const uniqueYears = [...new Set(students.map(s => s.year).filter(Boolean))].sort();

  if (loading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="flex items-center space-x-2">
            <Loader2 className="h-6 w-6 animate-spin" />
            <span>Loading student data...</span>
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
            <h1 className="text-2xl md:text-3xl font-bold">Student Overview</h1>
            <p className="text-muted-foreground">
              Monitor students in {userProfile?.branch?.toUpperCase()} department
            </p>
          </div>
          <Button className="w-full sm:w-auto">
            <Users className="w-4 h-4 mr-2" />
            Export Report
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center">
                <Users className="h-4 w-4 text-muted-foreground" />
                <div className="ml-2">
                  <p className="text-xl md:text-2xl font-bold">{students.length}</p>
                  <p className="text-xs text-muted-foreground">Total Students</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center">
                <GraduationCap className="h-4 w-4 text-muted-foreground" />
                <div className="ml-2">
                  <p className="text-xl md:text-2xl font-bold">
                    {students.filter(s => s.academic_performance.gpa >= 8.5).length}
                  </p>
                  <p className="text-xs text-muted-foreground">High Performers</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center">
                <MapPin className="h-4 w-4 text-muted-foreground" />
                <div className="ml-2">
                  <p className="text-xl md:text-2xl font-bold">
                    {students.filter(s => s.hostel_status === 'allocated').length}
                  </p>
                  <p className="text-xs text-muted-foreground">In Hostel</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center">
                <DollarSign className="h-4 w-4 text-muted-foreground" />
                <div className="ml-2">
                  <p className="text-xl md:text-2xl font-bold">
                    {students.filter(s => s.fee_status === 'pending').length}
                  </p>
                  <p className="text-xs text-muted-foreground">Fee Pending</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card>
          <CardHeader>
            <div className="flex flex-col md:flex-row items-stretch md:items-center gap-4">
              <div className="flex items-center space-x-2 flex-1">
                <Search className="h-4 w-4" />
                <Input
                  placeholder="Search students..."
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
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-full sm:w-40">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="hostel">In Hostel</SelectItem>
                    <SelectItem value="fee_pending">Fee Pending</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {filteredStudents.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No students found matching your criteria.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead className="hidden md:table-cell">Academic Performance</TableHead>
                      <TableHead className="hidden sm:table-cell">Attendance</TableHead>
                      <TableHead className="hidden lg:table-cell">Hostel Status</TableHead>
                      <TableHead>Fee Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredStudents.map((student) => (
                      <TableRow key={student.id}>
                        <TableCell>
                          <div>
                            <div className="font-medium">{student.full_name}</div>
                            <div className="text-sm text-muted-foreground">{student.user_id_custom}</div>
                            <div className="text-sm text-muted-foreground">Year {student.year}</div>
                          </div>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          <div className="space-y-1">
                            <div className="flex items-center space-x-2">
                              <Badge className={getGPAColor(student.academic_performance.gpa)}>
                                GPA: {student.academic_performance.gpa}
                              </Badge>
                            </div>
                            <div className="text-sm text-muted-foreground">
                              Sem {student.academic_performance.current_semester} • {student.academic_performance.credits_completed} credits
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          <Badge className={getAttendanceColor(student.academic_performance.attendance_percentage)}>
                            {student.academic_performance.attendance_percentage}%
                          </Badge>
                        </TableCell>
                        <TableCell className="hidden lg:table-cell">
                          <div className="space-y-1">
                            <Badge variant={student.hostel_status === 'allocated' ? 'default' : 'secondary'}>
                              {student.hostel_status === 'allocated' ? 'Allocated' : 'Not Allocated'}
                            </Badge>
                            {student.room_allocation && (
                              <div className="text-sm text-muted-foreground">
                                {student.room_allocation.room_number}, {student.room_allocation.hostel_name}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge className={getFeeStatusColor(student.fee_status)}>
                            {student.fee_status.replace('_', ' ').toUpperCase()}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" className="h-8 w-8 p-0">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem>View Academic Record</DropdownMenuItem>
                              <DropdownMenuItem>View Attendance</DropdownMenuItem>
                              <DropdownMenuItem>Check Fee Status</DropdownMenuItem>
                              <DropdownMenuItem>Send Message</DropdownMenuItem>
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
      </div>
    </AppLayout>
  );
}