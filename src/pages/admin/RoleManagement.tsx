import React, { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { Shield, Search, Users, Building, AlertTriangle, CheckCircle, ArrowLeft, UserCheck, MapPin, GraduationCap, Trash2 } from 'lucide-react';

interface UserProfile {
  id: string;
  user_id_custom: string;
  email: string;
  full_name: string;
  role: string;
  branch: string;
  gender: string;
  joining_year: number;
  is_active: boolean;
}

interface RoleAssignment {
  id: string;
  user_id: string;
  role: string;
  assigned_by: string;
  assigned_at: string;
  is_active: boolean;
  profiles: UserProfile | null;
}

interface HostelBlock {
  id: string;
  name: string;
  gender_type: string;
  is_active: boolean;
}

interface AdditionalRoleInfo {
  faculty_advisor?: { branch: string; joining_year: number }[];
  hostel_warden?: { hostel_block: string }[];
  hod?: { branch: string }[];
}

const RoleManagement = () => {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<UserProfile[]>([]);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [roleAssignments, setRoleAssignments] = useState<RoleAssignment[]>([]);
  const [hostelBlocks, setHostelBlocks] = useState<HostelBlock[]>([]);
  const [loading, setLoading] = useState(false);
  const [showAssignDialog, setShowAssignDialog] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [additionalRoleInfo, setAdditionalRoleInfo] = useState<Record<string, AdditionalRoleInfo>>({});
  
  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [branchFilter, setBranchFilter] = useState('all');

  // Role assignment form
  const [selectedRole, setSelectedRole] = useState('');
  const [selectedBranch, setSelectedBranch] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedHostelBlock, setSelectedHostelBlock] = useState('');
  const [conflictInfo, setConflictInfo] = useState<string>('');

  const roleOptions = [
    { value: 'faculty', label: 'Faculty Advisor', category: 'faculty' },
    { value: 'hod', label: 'Head of Department', category: 'faculty', needsBranch: true },
    { value: 'dean', label: 'Dean', category: 'faculty' },
    { value: 'hostel_warden', label: 'Hostel Warden', category: 'faculty', needsHostel: true },
    { value: 'attender', label: 'Attender', category: 'staff', needsHostel: true },
    { value: 'staff', label: 'Accountant', category: 'staff' },
    { value: 'mess_warden', label: 'Mess Warden', category: 'staff' }
  ];

  const branches = ['cs', 'ece', 'ee', 'me', 'ce', 'it', 'bt', 'ch'];
  const years = [2021, 2022, 2023, 2024, 2025];

  useEffect(() => {
    fetchUsers();
    fetchRoleAssignments();
    fetchHostelBlocks();
    fetchAdditionalRoleInfo();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [users, searchTerm, categoryFilter, branchFilter]);

  const fetchUsers = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('is_active', true)
        .order('full_name');

      if (error) throw error;
      setUsers(data || []);
    } catch (error) {
      console.error('Error fetching users:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch users',
        variant: 'destructive'
      });
    }
  };

  const fetchRoleAssignments = async () => {
    try {
      const { data, error } = await supabase
        .from('user_role_assignments')
        .select(`
          *,
          profiles (*)
        `)
        .eq('is_active', true)
        .order('assigned_at', { ascending: false });

      if (error) throw error;
      setRoleAssignments((data as any) || []);
    } catch (error) {
      console.error('Error fetching role assignments:', error);
    }
  };

  const fetchHostelBlocks = async () => {
    try {
      const { data, error } = await supabase
        .from('hostel_blocks')
        .select('*')
        .eq('is_active', true)
        .order('name');

      if (error) throw error;
      setHostelBlocks(data || []);
    } catch (error) {
      console.error('Error fetching hostel blocks:', error);
    }
  };

  const fetchAdditionalRoleInfo = async () => {
    try {
      // Fetch faculty advisor assignments
      const { data: faData } = await supabase
        .from('faculty_advisor_assignments')
        .select('faculty_id, branch, joining_year')
        .eq('is_active', true);

      // Fetch hostel warden assignments
      const { data: hwData } = await supabase
        .from('hostel_warden_assignments')
        .select(`
          warden_id,
          hostel_blocks (name)
        `)
        .eq('is_active', true);

      // Fetch HOD assignments
      const { data: hodData } = await supabase
        .from('hod_assignments')
        .select('hod_id, branch')
        .eq('is_active', true);

      const roleInfo: Record<string, AdditionalRoleInfo> = {};

      // Process faculty advisor data
      faData?.forEach(fa => {
        if (!roleInfo[fa.faculty_id]) roleInfo[fa.faculty_id] = {};
        if (!roleInfo[fa.faculty_id].faculty_advisor) roleInfo[fa.faculty_id].faculty_advisor = [];
        roleInfo[fa.faculty_id].faculty_advisor!.push({
          branch: fa.branch,
          joining_year: fa.joining_year
        });
      });

      // Process hostel warden data
      hwData?.forEach(hw => {
        if (!roleInfo[hw.warden_id]) roleInfo[hw.warden_id] = {};
        if (!roleInfo[hw.warden_id].hostel_warden) roleInfo[hw.warden_id].hostel_warden = [];
        roleInfo[hw.warden_id].hostel_warden!.push({
          hostel_block: (hw.hostel_blocks as any)?.name || 'Unknown'
        });
      });

      // Process HOD data
      hodData?.forEach(hod => {
        if (!roleInfo[hod.hod_id]) roleInfo[hod.hod_id] = {};
        if (!roleInfo[hod.hod_id].hod) roleInfo[hod.hod_id].hod = [];
        roleInfo[hod.hod_id].hod!.push({
          branch: hod.branch
        });
      });

      setAdditionalRoleInfo(roleInfo);
    } catch (error) {
      console.error('Error fetching additional role info:', error);
    }
  };

  const applyFilters = () => {
    let filtered = users;

    if (categoryFilter !== 'all') {
      filtered = filtered.filter(user => user.role === categoryFilter);
    }

    if (searchTerm) {
      filtered = filtered.filter(user =>
        user.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.user_id_custom.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.email.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (branchFilter !== 'all') {
      filtered = filtered.filter(user => user.branch === branchFilter);
    }

    setFilteredUsers(filtered);
  };

  const getUserCurrentRoles = (userId: string) => {
    return roleAssignments
      .filter(assignment => assignment.user_id === userId && assignment.is_active)
      .map(assignment => assignment.role);
  };

  const checkRoleConflicts = async (userId: string, newRole: string) => {
    const currentRoles = getUserCurrentRoles(userId);
    
    if (currentRoles.includes(newRole)) {
      return `User already has the ${newRole} role assigned.`;
    }

    // Check for specific role conflicts
    if (newRole === 'hostel_warden' && selectedHostelBlock) {
      const { data: existingWarden } = await supabase
        .from('hostel_warden_assignments')
        .select('warden_id, profiles(full_name)')
        .eq('hostel_block_id', selectedHostelBlock)
        .eq('is_active', true)
        .maybeSingle();

      if (existingWarden) {
        return `Hostel block already has an assigned warden: ${(existingWarden.profiles as any)?.full_name}. Do you want to replace them?`;
      }
    }

    if (newRole === 'hod' && selectedBranch) {
      const { data: existingHOD } = await supabase
        .from('hod_assignments')
        .select('hod_id, profiles(full_name)')
        .eq('branch', selectedBranch as any)
        .eq('is_active', true)
        .maybeSingle();

      if (existingHOD) {
        return `Branch already has an assigned HOD: ${(existingHOD.profiles as any)?.full_name}. Do you want to replace them?`;
      }
    }

    return '';
  };

  const handleRoleAssignment = async () => {
    if (!selectedUser || !selectedRole) return;

    try {
      setLoading(true);
      
      const conflict = await checkRoleConflicts(selectedUser.id, selectedRole);
      if (conflict) {
        setConflictInfo(conflict);
        setShowConfirmDialog(true);
        return;
      }

      await assignRole();
    } catch (error) {
      console.error('Error in role assignment:', error);
    } finally {
      setLoading(false);
    }
  };

  const assignRole = async (replaceExisting = false) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      // Handle role replacement if needed
      if (replaceExisting) {
        if (selectedRole === 'hostel_warden' && selectedHostelBlock) {
          await supabase
            .from('hostel_warden_assignments')
            .update({ is_active: false })
            .eq('hostel_block_id', selectedHostelBlock)
            .eq('is_active', true);
        } else if (selectedRole === 'hod' && selectedBranch) {
          await supabase
            .from('hod_assignments')
            .update({ is_active: false })
            .eq('branch', selectedBranch as any)
            .eq('is_active', true);
        }
      }
      
      // Insert role assignment
      const { error: roleError } = await supabase
        .from('user_role_assignments')
        .upsert({
          user_id: selectedUser!.id,
          role: selectedRole as any,
          assigned_by: user?.id || ''
        }, {
          onConflict: 'user_id,role'
        });

      if (roleError) throw roleError;

      // Handle specific role assignments
      if (selectedRole === 'faculty' && selectedBranch && selectedYear) {
        const { error: faError } = await supabase
          .from('faculty_advisor_assignments')
          .insert({
            faculty_id: selectedUser!.id,
            branch: selectedBranch as any,
            joining_year: parseInt(selectedYear),
            assigned_by: user?.id || ''
          });

        if (faError) console.warn('Faculty advisor assignment failed:', faError);
      }

      if (selectedRole === 'hostel_warden' && selectedHostelBlock) {
        const { error: hwError } = await supabase
          .from('hostel_warden_assignments')
          .insert({
            warden_id: selectedUser!.id,
            hostel_block_id: selectedHostelBlock,
            assigned_by: user?.id || ''
          });

        if (hwError) console.warn('Hostel warden assignment failed:', hwError);
      }

      if (selectedRole === 'hod' && selectedBranch) {
        const { error: hodError } = await supabase
          .from('hod_assignments')
          .insert({
            hod_id: selectedUser!.id,
            branch: selectedBranch as any,
            assigned_by: user?.id || ''
          });

        if (hodError) console.warn('HOD assignment failed:', hodError);
      }

      if (selectedRole === 'attender' && selectedHostelBlock) {
        const { error: staffError } = await supabase
          .from('hostel_staff_assignments')
          .insert({
            staff_id: selectedUser!.id,
            hostel_block_id: selectedHostelBlock,
            role_type: 'attender',
            assigned_by: user?.id || ''
          });

        if (staffError) console.warn('Staff assignment failed:', staffError);
      }

      toast({
        title: 'Success',
        description: `${selectedRole} role assigned successfully to ${selectedUser!.full_name}`,
      });

      resetForm();
      fetchRoleAssignments();
      fetchAdditionalRoleInfo();
    } catch (error) {
      console.error('Error assigning role:', error);
      toast({
        title: 'Error',
        description: 'Failed to assign role. Please try again.',
        variant: 'destructive'
      });
    }
  };

  const removeRole = async (assignmentId: string, userId: string, role: string) => {
    try {
      setLoading(true);
      
      const { error } = await supabase
        .from('user_role_assignments')
        .update({ is_active: false })
        .eq('id', assignmentId);

      if (error) throw error;

      // Remove additional role assignments
      if (role === 'faculty') {
        await supabase
          .from('faculty_advisor_assignments')
          .update({ is_active: false })
          .eq('faculty_id', userId);
      } else if (role === 'hostel_warden') {
        await supabase
          .from('hostel_warden_assignments')
          .update({ is_active: false })
          .eq('warden_id', userId);
      } else if (role === 'hod') {
        await supabase
          .from('hod_assignments')
          .update({ is_active: false })
          .eq('hod_id', userId);
      } else if (role === 'attender') {
        await supabase
          .from('hostel_staff_assignments')
          .update({ is_active: false })
          .eq('staff_id', userId);
      }

      toast({
        title: 'Success',
        description: 'Role removed successfully',
      });

      fetchRoleAssignments();
      fetchAdditionalRoleInfo();
    } catch (error) {
      console.error('Error removing role:', error);
      toast({
        title: 'Error',
        description: 'Failed to remove role',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setSelectedUser(null);
    setSelectedRole('');
    setSelectedBranch('');
    setSelectedYear('');
    setSelectedHostelBlock('');
    setConflictInfo('');
    setShowAssignDialog(false);
    setShowConfirmDialog(false);
  };

  const openAssignDialog = (user: UserProfile) => {
    setSelectedUser(user);
    setShowAssignDialog(true);
  };

  const roleConfig = roleOptions.find(r => r.value === selectedRole);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Role Management</h1>
            <p className="text-muted-foreground">
              Assign and manage user roles and permissions
            </p>
          </div>
        </div>

        {/* Filters */}
        <Card>
          <CardHeader>
            <CardTitle>Search & Filter Users</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label>Search</Label>
                <div className="relative">
                  <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Name, ID, or email"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-8"
                  />
                </div>
              </div>
              <div>
                <Label>Category</Label>
                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder="All categories" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    <SelectItem value="faculty">Faculty</SelectItem>
                    <SelectItem value="staff">Staff</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Branch</Label>
                <Select value={branchFilter} onValueChange={setBranchFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder="All branches" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Branches</SelectItem>
                    {branches.map(branch => (
                      <SelectItem key={branch} value={branch}>{branch.toUpperCase()}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Users Table */}
        <Card>
          <CardHeader>
            <CardTitle>Users ({filteredUsers.length})</CardTitle>
            <CardDescription>
              Select a user to assign roles and view current assignments
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead>Current Roles</TableHead>
                  <TableHead>Additional Details</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.map((user) => {
                  const currentRoles = getUserCurrentRoles(user.id);
                  const additionalInfo = additionalRoleInfo[user.id];
                  
                  return (
                    <TableRow key={user.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">{user.full_name}</div>
                          <div className="text-sm text-muted-foreground">
                            {user.user_id_custom} • {user.email}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {user.role}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {user.branch ? (
                          <Badge variant="secondary">
                            {user.branch.toUpperCase()}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {currentRoles.map((role, index) => (
                            <Badge key={index} variant="default">
                              {role}
                            </Badge>
                          ))}
                          {currentRoles.length === 0 && (
                            <span className="text-muted-foreground">No additional roles</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          {additionalInfo?.faculty_advisor && (
                            <div>FA: {additionalInfo.faculty_advisor.map(fa => `${fa.branch.toUpperCase()} ${fa.joining_year}`).join(', ')}</div>
                          )}
                          {additionalInfo?.hostel_warden && (
                            <div>Warden: {additionalInfo.hostel_warden.map(hw => hw.hostel_block).join(', ')}</div>
                          )}
                          {additionalInfo?.hod && (
                            <div>HOD: {additionalInfo.hod.map(h => h.branch.toUpperCase()).join(', ')}</div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Button
                          size="sm"
                          onClick={() => openAssignDialog(user)}
                        >
                          <UserCheck className="h-4 w-4 mr-2" />
                          Manage Roles
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Current Role Assignments */}
        <Card>
          <CardHeader>
            <CardTitle>Current Role Assignments</CardTitle>
            <CardDescription>
              View and remove existing role assignments
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Assigned At</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {roleAssignments.map((assignment) => (
                  <TableRow key={assignment.id}>
                    <TableCell>
                      <div>
                        <div className="font-medium">{assignment.profiles?.full_name}</div>
                        <div className="text-sm text-muted-foreground">
                          {assignment.profiles?.user_id_custom}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="default">
                        {assignment.role}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {new Date(assignment.assigned_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="outline" size="sm">
                            <Trash2 className="h-4 w-4 mr-2" />
                            Remove
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Remove Role Assignment</AlertDialogTitle>
                            <AlertDialogDescription>
                              Are you sure you want to remove the {assignment.role} role from {assignment.profiles?.full_name}? This action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => removeRole(assignment.id, assignment.user_id, assignment.role)}
                            >
                              Remove Role
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Assign Role Dialog */}
        <Dialog open={showAssignDialog} onOpenChange={setShowAssignDialog}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Assign Role</DialogTitle>
              <DialogDescription>
                Assign a new role to {selectedUser?.full_name}
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-4">
              <div>
                <Label>Select Role</Label>
                <Select value={selectedRole} onValueChange={setSelectedRole}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a role" />
                  </SelectTrigger>
                  <SelectContent>
                    {roleOptions.map((role) => (
                      <SelectItem key={role.value} value={role.value}>
                        {role.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {roleConfig?.needsBranch && (
                <div>
                  <Label>Branch</Label>
                  <Select value={selectedBranch} onValueChange={setSelectedBranch}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select branch" />
                    </SelectTrigger>
                    <SelectContent>
                      {branches.map(branch => (
                        <SelectItem key={branch} value={branch}>
                          {branch.toUpperCase()}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {selectedRole === 'faculty' && (
                <div>
                  <Label>Joining Year (for Faculty Advisor)</Label>
                  <Select value={selectedYear} onValueChange={setSelectedYear}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select year" />
                    </SelectTrigger>
                    <SelectContent>
                      {years.map(year => (
                        <SelectItem key={year} value={year.toString()}>
                          {year}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {roleConfig?.needsHostel && (
                <div>
                  <Label>Hostel Block</Label>
                  <Select value={selectedHostelBlock} onValueChange={setSelectedHostelBlock}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select hostel block" />
                    </SelectTrigger>
                    <SelectContent>
                      {hostelBlocks.map(block => (
                        <SelectItem key={block.id} value={block.id}>
                          {block.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={resetForm}>
                Cancel
              </Button>
              <Button 
                onClick={handleRoleAssignment}
                disabled={loading || !selectedRole}
              >
                {loading ? 'Assigning...' : 'Assign Role'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Conflict Confirmation Dialog */}
        <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Role Assignment Conflict</AlertDialogTitle>
              <AlertDialogDescription>
                {conflictInfo}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setShowConfirmDialog(false)}>
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction onClick={() => {
                setShowConfirmDialog(false);
                assignRole(true);
              }}>
                Proceed
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </AppLayout>
  );
};

export default RoleManagement;