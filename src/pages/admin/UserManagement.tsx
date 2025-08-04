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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { Plus, Search, Filter, Upload, Download, Edit, Trash2, Eye, FileSpreadsheet, Shield } from 'lucide-react';
import * as XLSX from 'xlsx';
import { SystemReset } from '@/components/admin/SystemReset';


interface UserProfile {
  id: string;
  user_id_custom: string;
  email: string;
  full_name: string;
  role: string;
  branch: string;
  year: number;
  phone: string;
  is_active: boolean;
  created_at: string;
}

const UserManagement = () => {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // Form state for creating new user
  const [newUser, setNewUser] = useState({
    email: '',
    full_name: '',
    role: 'student',
    branch: '',
    year: new Date().getFullYear(),
    gender: ''
  });

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setUsers(data || []);
    } catch (error) {
      console.error('Error fetching users:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch users',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const createUser = async () => {
    try {
      // For admin roles, use null for branch and year
      const isAdminRole = ['admin', 'sub_admin'].includes(newUser.role);
      
      // Generate a custom user ID first
      const generatedId = await supabase.rpc('generate_user_id', {
        p_role: newUser.role as any,
        p_branch: isAdminRole ? null : (newUser.branch as any),
        p_year: isAdminRole ? null : newUser.year
      });

      if (generatedId.error) throw generatedId.error;

      // Use signUp to properly trigger the handle_new_user function
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: newUser.email,
        password: 'TempPass@123', // Temporary password
        options: {
          emailRedirectTo: `${window.location.origin}/`,
          data: {
            user_id_custom: generatedId.data,
            full_name: newUser.full_name,
            role: newUser.role,
            branch: isAdminRole ? null : newUser.branch,
            year: isAdminRole ? null : newUser.year,
            gender: newUser.gender
          }
        }
      });

      if (authError) throw authError;

      toast({
        title: 'Success',
        description: `User created successfully with ID: ${generatedId.data}`,
      });

      setIsCreateDialogOpen(false);
      setNewUser({
        email: '',
        full_name: '',
        role: 'student',
        branch: '',
        year: new Date().getFullYear(),
        gender: ''
      });
      
      fetchUsers();
    } catch (error) {
      console.error('Error creating user:', error);
      toast({
        title: 'Error',
        description: 'Failed to create user. Please check the console for details.',
        variant: 'destructive'
      });
    }
  };

  const downloadTemplate = () => {
    const template = [
      {
        full_name: 'John Doe',
        email: 'john.doe@example.com',
        role: 'student',
        branch: 'cs',
        year: 2024,
        gender: 'Male'
      }
    ];

    const ws = XLSX.utils.json_to_sheet(template);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Users Template');
    
    XLSX.writeFile(wb, 'users_template.xlsx');

    toast({
      title: 'Success',
      description: 'Template downloaded successfully',
    });
  };

  const downloadUsers = () => {
    const exportData = users.map(user => ({
      user_id_custom: user.user_id_custom,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      branch: user.branch,
      year: user.year,
      phone: user.phone,
      is_active: user.is_active ? 'Yes' : 'No',
      created_at: new Date(user.created_at).toLocaleDateString()
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Users');
    
    XLSX.writeFile(wb, `users_export_${new Date().toISOString().split('T')[0]}.xlsx`);

    toast({
      title: 'Success',
      description: 'Users exported successfully',
    });
  };

  const handleFileUpload = async () => {
    if (!uploadFile) {
      toast({
        title: 'Error',
        description: 'Please select a file to upload',
        variant: 'destructive'
      });
      return;
    }

    setUploading(true);

    try {
      const data = await uploadFile.arrayBuffer();
      const workbook = XLSX.read(data);
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData = XLSX.utils.sheet_to_json(worksheet);

      // Validate and create users
      let successCount = 0;
      let errorCount = 0;

      for (const row of jsonData as any[]) {
        try {
          if (!row.full_name || !row.role || !row.gender) {
            errorCount++;
            continue;
          }

          // Generate ID for each user
          const generatedId = await supabase.rpc('generate_user_id', {
            p_role: row.role,
            p_branch: row.branch,
            p_year: row.year
          });

          if (generatedId.error) {
            errorCount++;
            continue;
          }

          // Use signUp to properly create user and trigger database functions
          const { error } = await supabase.auth.signUp({
            email: row.email || `${generatedId.data.toLowerCase()}@iiitr.ac.in`,
            password: 'TempPass@123',
            options: {
              emailRedirectTo: `${window.location.origin}/`,
              data: {
                user_id_custom: generatedId.data,
                full_name: row.full_name,
                role: row.role,
                branch: row.branch,
                year: row.year,
                gender: row.gender
              }
            }
          });

          if (error) {
            errorCount++;
            console.error('Error creating user:', error);
          } else {
            successCount++;
          }
        } catch (error) {
          errorCount++;
          console.error('Error processing row:', error);
        }
      }

      toast({
        title: 'Upload Complete',
        description: `Successfully created ${successCount} users. ${errorCount} failed.`,
        variant: successCount > 0 ? 'default' : 'destructive'
      });

      setIsUploadDialogOpen(false);
      setUploadFile(null);
      fetchUsers();
    } catch (error) {
      console.error('Error processing file:', error);
      toast({
        title: 'Error',
        description: 'Failed to process upload file',
        variant: 'destructive'
      });
    } finally {
      setUploading(false);
    }
  };

  const deleteUser = async (userId: string) => {
    try {
      // Delete from auth and profiles
      const { error: profileError } = await supabase
        .from('profiles')
        .delete()
        .eq('id', userId);

      if (profileError) throw profileError;

      const { error: authError } = await supabase.auth.admin.deleteUser(userId);
      if (authError) console.warn('Auth user may not exist:', authError);

      toast({
        title: 'Success',
        description: 'User deleted successfully',
      });

      fetchUsers();
    } catch (error) {
      console.error('Error deleting user:', error);
      toast({
        title: 'Error',
        description: 'Failed to delete user',
        variant: 'destructive'
      });
    }
  };

  const filteredUsers = users.filter(user => {
    const matchesSearch = user.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         user.user_id_custom.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = roleFilter === 'all' || user.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const getRoleBadgeColor = (role: string) => {
    const colors: { [key: string]: string } = {
      'admin': 'bg-destructive/10 text-destructive border-destructive/20',
      'sub_admin': 'bg-warning/10 text-warning border-warning/20',
      'faculty': 'bg-primary/10 text-primary border-primary/20',
      'student': 'bg-success/10 text-success border-success/20',
      'staff': 'bg-info/10 text-info border-info/20',
      'hod': 'bg-accent text-accent-foreground border-border',
      'dean': 'bg-secondary text-secondary-foreground border-border'
    };
    return colors[role] || 'bg-muted text-muted-foreground border-border';
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* System Reset & Hierarchical Seeding */}
        <SystemReset />
        
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-foreground">User Management</h1>
            <p className="text-muted-foreground">Manage students, faculty, and staff</p>
          </div>
          
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={downloadTemplate}>
              <FileSpreadsheet className="h-4 w-4 mr-2" />
              Template
            </Button>
            <Dialog open={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm">
                  <Upload className="h-4 w-4 mr-2" />
                  Upload
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Upload Users</DialogTitle>
                  <DialogDescription>
                    Upload an Excel file to create multiple users at once
                  </DialogDescription>
                </DialogHeader>
                
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label htmlFor="upload-file">Excel File</Label>
                    <Input
                      id="upload-file"
                      type="file"
                      accept=".xlsx,.xls"
                      onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                    />
                    <p className="text-xs text-muted-foreground">
                      Upload Excel file with columns: full_name, email, role, branch, year, gender
                    </p>
                  </div>
                </div>
                
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setIsUploadDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleFileUpload} disabled={uploading}>
                    {uploading ? 'Uploading...' : 'Upload'}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
            <Button variant="outline" size="sm" onClick={downloadUsers}>
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
            <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Add User
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Create New User</DialogTitle>
                  <DialogDescription>
                    Add a new user to the system. They will receive login credentials.
                  </DialogDescription>
                </DialogHeader>
                
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label htmlFor="full_name">Full Name</Label>
                    <Input
                      id="full_name"
                      value={newUser.full_name}
                      onChange={(e) => setNewUser(prev => ({ ...prev, full_name: e.target.value }))}
                      placeholder="Enter full name"
                    />
                  </div>
                  
                  <div className="grid gap-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={newUser.email}
                      onChange={(e) => setNewUser(prev => ({ ...prev, email: e.target.value }))}
                      placeholder="Enter email address"
                    />
                  </div>
                  
                  <div className="grid gap-2">
                    <Label htmlFor="role">Role</Label>
                    <Select value={newUser.role} onValueChange={(value) => setNewUser(prev => ({ ...prev, role: value }))}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="student">Student</SelectItem>
                        <SelectItem value="faculty">Faculty</SelectItem>
                        <SelectItem value="staff">Staff</SelectItem>
                        <SelectItem value="sub_admin">Sub Admin</SelectItem>
                        <SelectItem value="admin">Admin</SelectItem>
                        <SelectItem value="hod">HOD</SelectItem>
                        <SelectItem value="dean">Dean</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  {/* Only show branch and year for non-admin roles */}
                  {!['admin', 'sub_admin'].includes(newUser.role) && (
                    <div className="grid grid-cols-2 gap-2">
                      <div className="grid gap-2">
                        <Label htmlFor="branch">Branch</Label>
                        <Select value={newUser.branch} onValueChange={(value) => setNewUser(prev => ({ ...prev, branch: value }))}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select branch" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="cs">Computer Science</SelectItem>
                            <SelectItem value="ece">Electronics & Communication</SelectItem>
                            <SelectItem value="ee">Electrical Engineering</SelectItem>
                            <SelectItem value="me">Mechanical Engineering</SelectItem>
                            <SelectItem value="ce">Civil Engineering</SelectItem>
                            <SelectItem value="it">Information Technology</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      
                      <div className="grid gap-2">
                        <Label htmlFor="year">Year</Label>
                        <Input
                          id="year"
                          type="number"
                          value={newUser.year}
                          onChange={(e) => setNewUser(prev => ({ ...prev, year: parseInt(e.target.value) }))}
                        />
                      </div>
                    </div>
                  )}
                  
                  <div className="grid gap-2">
                    <Label htmlFor="gender">Gender</Label>
                    <Select value={newUser.gender} onValueChange={(value) => setNewUser(prev => ({ ...prev, gender: value }))}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select gender" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Male">Male</SelectItem>
                        <SelectItem value="Female">Female</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={createUser}>
                    Create User
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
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
                    placeholder="Search users..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-8"
                  />
                </div>
              </div>
              <Select value={roleFilter} onValueChange={setRoleFilter}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Filter by role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Roles</SelectItem>
                  <SelectItem value="student">Students</SelectItem>
                  <SelectItem value="faculty">Faculty</SelectItem>
                  <SelectItem value="staff">Staff</SelectItem>
                  <SelectItem value="admin">Admins</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Users Table */}
        <Card>
          <CardHeader>
            <CardTitle>Users ({filteredUsers.length})</CardTitle>
            <CardDescription>
              Manage all system users and their roles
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
                    <TableHead>User ID</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Branch/Year</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUsers.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="font-mono text-sm">
                        {user.user_id_custom}
                      </TableCell>
                      <TableCell className="font-medium">
                        {user.full_name}
                      </TableCell>
                      <TableCell>{user.email}</TableCell>
                      <TableCell>
                        <Badge className={`text-xs border ${getRoleBadgeColor(user.role)}`}>
                          {user.role.replace('_', ' ').toUpperCase()}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {user.branch && user.year ? `${user.branch.toUpperCase()} - ${user.year}` : 'N/A'}
                      </TableCell>
                      <TableCell>
                        <Badge variant={user.is_active ? 'default' : 'secondary'}>
                          {user.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon">
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon">
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon"
                            onClick={() => deleteUser(user.id)}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
};

export default UserManagement;