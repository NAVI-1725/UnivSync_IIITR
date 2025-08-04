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
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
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
  Calendar as CalendarIcon, 
  FileText, 
  Eye,
  CheckCircle,
  XCircle,
  Clock,
  User,
  FileBarChart
} from 'lucide-react';

interface LeaveRecord {
  id: string;
  user_id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  status: string;
  reason: string;
  created_at: string;
  user_profile?: {
    user_id_custom: string;
    full_name: string;
    branch: string;
    role: string;
    joining_year?: number;
  };
}

interface FilterState {
  role: string;
  status: string;
  leave_type: string;
  joining_year: string;
  branch: string;
  start_date: Date | undefined;
  end_date: Date | undefined;
}

const LeaveReports = () => {
  const { userProfile } = useAuth();
  const { getStudentYearDisplay } = useYearLogic();
  const [leaveRecords, setLeaveRecords] = useState<LeaveRecord[]>([]);
  const [filteredRecords, setFilteredRecords] = useState<LeaveRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedColumns, setSelectedColumns] = useState({
    user_id: true,
    name: true,
    role: true,
    branch: true,
    leave_type: true,
    start_date: true,
    end_date: true,
    status: true,
    reason: false,
    created_at: false
  });
  
  const [filters, setFilters] = useState<FilterState>({
    role: '',
    status: '',
    leave_type: '',
    joining_year: '',
    branch: '',
    start_date: undefined,
    end_date: undefined
  });

  const roles = ['student', 'faculty', 'staff', 'hod', 'dean'];
  const statuses = ['pending', 'approved', 'rejected', 'dean_approved'];
  const leaveTypes = ['sick', 'casual', 'emergency', 'academic'];
  const branches = ['cs', 'ece', 'ee', 'me', 'ce', 'it', 'bt', 'ch'];
  const joiningYears = [2021, 2022, 2023, 2024, 2025];

  useEffect(() => {
    fetchLeaveRecords();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [leaveRecords, filters]);

  const fetchLeaveRecords = async () => {
    try {
      setLoading(true);
      
      const { data: leaves, error: leavesError } = await supabase
        .from('leave_requests')
        .select(`
          id,
          user_id,
          leave_type,
          start_date,
          end_date,
          status,
          reason,
          created_at
        `)
        .order('created_at', { ascending: false });

      if (leavesError) throw leavesError;

      // Fetch user profiles
      const userIds = leaves?.map(l => l.user_id).filter(Boolean) || [];
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id, user_id_custom, full_name, branch, role, joining_year')
        .in('id', userIds);

      if (profilesError) throw profilesError;

      const enrichedLeaves = leaves?.map(leave => ({
        ...leave,
        user_profile: profiles?.find(p => p.id === leave.user_id)
      })) || [];

      setLeaveRecords(enrichedLeaves);
    } catch (error) {
      console.error('Error fetching leave records:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch leave records',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = leaveRecords;

    if (filters.role) {
      filtered = filtered.filter(record => record.user_profile?.role === filters.role);
    }
    if (filters.status) {
      filtered = filtered.filter(record => record.status === filters.status);
    }
    if (filters.leave_type) {
      filtered = filtered.filter(record => record.leave_type === filters.leave_type);
    }
    if (filters.branch) {
      filtered = filtered.filter(record => record.user_profile?.branch === filters.branch);
    }
    if (filters.joining_year) {
      filtered = filtered.filter(record => 
        record.user_profile?.joining_year?.toString() === filters.joining_year
      );
    }
    if (filters.start_date) {
      filtered = filtered.filter(record => 
        new Date(record.start_date) >= filters.start_date!
      );
    }
    if (filters.end_date) {
      filtered = filtered.filter(record => 
        new Date(record.end_date) <= filters.end_date!
      );
    }

    setFilteredRecords(filtered);
  };

  const exportToPDF = () => {
    const doc = new jsPDF();
    
    // Add header
    doc.setFontSize(20);
    doc.text('IIIT Raichur - Leave Reports', 20, 20);
    doc.setFontSize(12);
    doc.text(`Generated by: ${userProfile?.user_id_custom}`, 20, 30);
    doc.text(`Generated at: ${new Date().toLocaleString()}`, 20, 35);
    
    // Prepare table data
    const tableColumns: string[] = [];
    const columnKeys: string[] = [];
    
    if (selectedColumns.user_id) { tableColumns.push('User ID'); columnKeys.push('user_id'); }
    if (selectedColumns.name) { tableColumns.push('Name'); columnKeys.push('name'); }
    if (selectedColumns.role) { tableColumns.push('Role'); columnKeys.push('role'); }
    if (selectedColumns.branch) { tableColumns.push('Branch'); columnKeys.push('branch'); }
    if (selectedColumns.leave_type) { tableColumns.push('Leave Type'); columnKeys.push('leave_type'); }
    if (selectedColumns.start_date) { tableColumns.push('Start Date'); columnKeys.push('start_date'); }
    if (selectedColumns.end_date) { tableColumns.push('End Date'); columnKeys.push('end_date'); }
    if (selectedColumns.status) { tableColumns.push('Status'); columnKeys.push('status'); }
    if (selectedColumns.reason) { tableColumns.push('Reason'); columnKeys.push('reason'); }
    if (selectedColumns.created_at) { tableColumns.push('Created'); columnKeys.push('created_at'); }

    const tableRows = filteredRecords.map(record => {
      const row: any[] = [];
      columnKeys.forEach(key => {
        switch (key) {
          case 'user_id':
            row.push(record.user_profile?.user_id_custom || 'N/A');
            break;
          case 'name':
            row.push(record.user_profile?.full_name || 'N/A');
            break;
          case 'role':
            row.push(record.user_profile?.role?.toUpperCase() || 'N/A');
            break;
          case 'branch':
            row.push(record.user_profile?.branch?.toUpperCase() || 'N/A');
            break;
          case 'leave_type':
            row.push(record.leave_type);
            break;
          case 'start_date':
            row.push(format(new Date(record.start_date), 'dd/MM/yyyy'));
            break;
          case 'end_date':
            row.push(format(new Date(record.end_date), 'dd/MM/yyyy'));
            break;
          case 'status':
            row.push(record.status.toUpperCase());
            break;
          case 'reason':
            row.push(record.reason.substring(0, 50) + (record.reason.length > 50 ? '...' : ''));
            break;
          case 'created_at':
            row.push(format(new Date(record.created_at), 'dd/MM/yyyy'));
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
      styles: { fontSize: 8 },
      headStyles: { fillColor: [41, 128, 185] },
    });

    // Add footer
    const pageCount = (doc as any).internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.text(`Page ${i} of ${pageCount}`, doc.internal.pageSize.width - 30, doc.internal.pageSize.height - 10);
    }

    doc.save(`leave-reports-${format(new Date(), 'yyyy-MM-dd')}.pdf`);
    
    toast({
      title: 'Export Successful',
      description: 'Leave reports exported to PDF successfully',
    });
  };

  const exportToCSV = () => {
    const headers: string[] = [];
    const keys: string[] = [];
    
    if (selectedColumns.user_id) { headers.push('User ID'); keys.push('user_id'); }
    if (selectedColumns.name) { headers.push('Name'); keys.push('name'); }
    if (selectedColumns.role) { headers.push('Role'); keys.push('role'); }
    if (selectedColumns.branch) { headers.push('Branch'); keys.push('branch'); }
    if (selectedColumns.leave_type) { headers.push('Leave Type'); keys.push('leave_type'); }
    if (selectedColumns.start_date) { headers.push('Start Date'); keys.push('start_date'); }
    if (selectedColumns.end_date) { headers.push('End Date'); keys.push('end_date'); }
    if (selectedColumns.status) { headers.push('Status'); keys.push('status'); }
    if (selectedColumns.reason) { headers.push('Reason'); keys.push('reason'); }
    if (selectedColumns.created_at) { headers.push('Created'); keys.push('created_at'); }

    const csvContent = [
      headers.join(','),
      ...filteredRecords.map(record => 
        keys.map(key => {
          let value = '';
          switch (key) {
            case 'user_id':
              value = record.user_profile?.user_id_custom || 'N/A';
              break;
            case 'name':
              value = record.user_profile?.full_name || 'N/A';
              break;
            case 'role':
              value = record.user_profile?.role || 'N/A';
              break;
            case 'branch':
              value = record.user_profile?.branch || 'N/A';
              break;
            case 'leave_type':
              value = record.leave_type;
              break;
            case 'start_date':
              value = record.start_date;
              break;
            case 'end_date':
              value = record.end_date;
              break;
            case 'status':
              value = record.status;
              break;
            case 'reason':
              value = `"${record.reason.replace(/"/g, '""')}"`;
              break;
            case 'created_at':
              value = record.created_at;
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
    a.download = `leave-reports-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);

    toast({
      title: 'Export Successful',
      description: 'Leave reports exported to CSV successfully',
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
      case 'dean_approved':
        return <Badge variant="default" className="bg-green-100 text-green-800">Approved</Badge>;
      case 'rejected':
        return <Badge variant="destructive">Rejected</Badge>;
      case 'pending':
        return <Badge variant="secondary">Pending</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <AppLayout>
      <div className="container mx-auto p-6">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-bold">Leave Reports</h1>
            <p className="text-muted-foreground">
              Generate and export comprehensive leave reports with advanced filtering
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
                <Label>Role</Label>
                <Select value={filters.role} onValueChange={(value) => setFilters({...filters, role: value})}>
                  <SelectTrigger>
                    <SelectValue placeholder="All roles" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All roles</SelectItem>
                    {roles.map(role => (
                      <SelectItem key={role} value={role}>{role.toUpperCase()}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Status</Label>
                <Select value={filters.status} onValueChange={(value) => setFilters({...filters, status: value})}>
                  <SelectTrigger>
                    <SelectValue placeholder="All statuses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All statuses</SelectItem>
                    {statuses.map(status => (
                      <SelectItem key={status} value={status}>{status.toUpperCase()}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Leave Type</Label>
                <Select value={filters.leave_type} onValueChange={(value) => setFilters({...filters, leave_type: value})}>
                  <SelectTrigger>
                    <SelectValue placeholder="All types" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All types</SelectItem>
                    {leaveTypes.map(type => (
                      <SelectItem key={type} value={type}>{type.toUpperCase()}</SelectItem>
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
                <Label>Date Range</Label>
                <div className="flex gap-2">
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full justify-start text-left font-normal">
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {filters.start_date ? format(filters.start_date, "PPP") : "Start date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={filters.start_date}
                        onSelect={(date) => setFilters({...filters, start_date: date})}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                <div className="mt-2">
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full justify-start text-left font-normal">
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {filters.end_date ? format(filters.end_date, "PPP") : "End date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={filters.end_date}
                        onSelect={(date) => setFilters({...filters, end_date: date})}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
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
                        {key.replace('_', ' ').toUpperCase()}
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
                <FileBarChart className="w-4 h-4 mr-2" />
                Leave Records ({filteredRecords.length})
              </CardTitle>
              <CardDescription>
                Showing {filteredRecords.length} of {leaveRecords.length} total records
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
                        {selectedColumns.user_id && <TableHead>User ID</TableHead>}
                        {selectedColumns.name && <TableHead>Name</TableHead>}
                        {selectedColumns.role && <TableHead>Role</TableHead>}
                        {selectedColumns.branch && <TableHead>Branch</TableHead>}
                        {selectedColumns.leave_type && <TableHead>Type</TableHead>}
                        {selectedColumns.start_date && <TableHead>Start</TableHead>}
                        {selectedColumns.end_date && <TableHead>End</TableHead>}
                        {selectedColumns.status && <TableHead>Status</TableHead>}
                        {selectedColumns.reason && <TableHead>Reason</TableHead>}
                        {selectedColumns.created_at && <TableHead>Created</TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRecords.map((record) => (
                        <TableRow key={record.id}>
                          {selectedColumns.user_id && (
                            <TableCell className="font-mono">
                              {record.user_profile?.user_id_custom || 'N/A'}
                            </TableCell>
                          )}
                          {selectedColumns.name && (
                            <TableCell>{record.user_profile?.full_name || 'N/A'}</TableCell>
                          )}
                          {selectedColumns.role && (
                            <TableCell>
                              <Badge variant="outline">
                                {record.user_profile?.role?.toUpperCase() || 'N/A'}
                              </Badge>
                            </TableCell>
                          )}
                          {selectedColumns.branch && (
                            <TableCell>
                              {record.user_profile?.branch?.toUpperCase() || 'N/A'}
                            </TableCell>
                          )}
                          {selectedColumns.leave_type && (
                            <TableCell>{record.leave_type}</TableCell>
                          )}
                          {selectedColumns.start_date && (
                            <TableCell>{format(new Date(record.start_date), 'dd/MM/yyyy')}</TableCell>
                          )}
                          {selectedColumns.end_date && (
                            <TableCell>{format(new Date(record.end_date), 'dd/MM/yyyy')}</TableCell>
                          )}
                          {selectedColumns.status && (
                            <TableCell>{getStatusBadge(record.status)}</TableCell>
                          )}
                          {selectedColumns.reason && (
                            <TableCell className="max-w-xs truncate">
                              {record.reason}
                            </TableCell>
                          )}
                          {selectedColumns.created_at && (
                            <TableCell>{format(new Date(record.created_at), 'dd/MM/yyyy')}</TableCell>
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

export default LeaveReports;