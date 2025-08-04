import React, { useState, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { Users, UserPlus, FileSpreadsheet, Settings } from 'lucide-react';

const BRANCHES = [
  { value: 'cs', label: 'Computer Science' },
  { value: 'ece', label: 'Electronics & Communication' },
  { value: 'me', label: 'Mechanical Engineering' },
  { value: 'ce', label: 'Civil Engineering' },
  { value: 'ee', label: 'Electrical Engineering' },
  { value: 'ch', label: 'Chemical Engineering' },
  { value: 'bt', label: 'Biotechnology' },
  { value: 'ph', label: 'Physics' },
  { value: 'cy', label: 'Chemistry' },
  { value: 'ma', label: 'Mathematics' },
  { value: 'hs', label: 'Humanities & Social Sciences' }
];

const OCCUPATIONS = [
  { value: 'office_staff', label: 'Office Staff' },
  { value: 'electrician', label: 'Electrician' },
  { value: 'attender', label: 'Attender' },
  { value: 'security', label: 'Security' },
  { value: 'other', label: 'Other' }
];

const MODULES = [
  'user_management',
  'course_management',
  'grievance_management',
  'leave_management',
  'fee_management',
  'hostel_management',
  'mess_management'
];

interface UserFormData {
  full_name: string;
  branch?: string;
  year?: number;
  year_joined?: number;
  occupation?: string;
  gender: string;
  password?: string;
  module_access?: string[];
}

export const UserManagement = () => {
  const [activeTab, setActiveTab] = useState('students');
  const [formData, setFormData] = useState<UserFormData>({
    full_name: '',
    branch: '',
    year: new Date().getFullYear(),
    year_joined: new Date().getFullYear(),
    gender: '',
    password: '',
    module_access: []
  });
  const [creating, setCreating] = useState(false);

  const generateEmail = useCallback((userId: string) => {
    return `${userId.toLowerCase()}@iiitr.ac.in`;
  }, []);

  const createUser = async (role: 'student' | 'faculty' | 'staff' | 'sub_admin') => {
    setCreating(true);
    
    try {
      // Generate ID first - for now using existing function, we'll handle staff separately
      let generatedId;
      let idError;
      
      if (role === 'staff') {
        // For staff, create a simple ID for now
        const year = formData.year_joined || new Date().getFullYear();
        const occupation = formData.occupation || 'other';
        const occupationAbbrev = occupation === 'office_staff' ? 'OF' : 
                                occupation === 'electrician' ? 'EL' : 
                                occupation === 'attender' ? 'AT' : 
                                occupation === 'security' ? 'SE' : 'OT';
        
        // Get a simple counter for now
        const timestamp = Date.now().toString().slice(-4);
        generatedId = `SF${occupationAbbrev}${year}B${timestamp}`;
      } else {
        const response = await supabase.rpc('generate_user_id', {
          p_role: role,
          p_branch: formData.branch as any || null,
          p_year: role === 'student' ? formData.year : formData.year_joined || null
        });
        generatedId = response.data;
        idError = response.error;
      }

      if (idError) throw idError;

      const email = generateEmail(generatedId);
      const password = formData.password || generatedId;

      // Use edge function to create user without auto-login
      const { data: createUserData, error: authError } = await supabase.functions.invoke('create-user', {
        body: {
          email,
          password,
          userData: {
            user_id_custom: generatedId,
            full_name: formData.full_name,
            role,
            branch: formData.branch,
            year: formData.year,
            gender: formData.gender
          }
        }
      });

      if (authError) throw authError;

      const authData = createUserData?.user;

      // Send credentials email
      try {
        await supabase.functions.invoke('send-user-credentials', {
          body: {
            to: email,
            userId: generatedId,
            password,
            fullName: formData.full_name
          }
        });
      } catch (emailError) {
        console.warn('Email sending failed:', emailError);
        // Don't fail the user creation if email fails
      }

      toast({
        title: 'User Created Successfully!',
        description: `${role.charAt(0).toUpperCase() + role.slice(1)} created with ID: ${generatedId}`,
      });

      // Reset form
      setFormData({
        full_name: '',
        branch: '',
        year: new Date().getFullYear(),
        year_joined: new Date().getFullYear(),
        gender: '',
        password: '',
        module_access: []
      });

    } catch (error: any) {
      console.error('Error creating user:', error);
      toast({
        title: 'Error',
        description: `Failed to create user: ${error.message}`,
        variant: 'destructive'
      });
    } finally {
      setCreating(false);
    }
  };

  const renderStudentForm = () => (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserPlus className="h-5 w-5" />
          Create Student
        </CardTitle>
        <CardDescription>
          Add new students to the system with auto-generated IDs
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="student-name">Full Name</Label>
            <Input
              id="student-name"
              value={formData.full_name}
              onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
              placeholder="Enter student name"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="student-branch">Branch</Label>
            <Select value={formData.branch} onValueChange={(value) => setFormData({ ...formData, branch: value })}>
              <SelectTrigger>
                <SelectValue placeholder="Select branch" />
              </SelectTrigger>
              <SelectContent>
                {BRANCHES.map((branch) => (
                  <SelectItem key={branch.value} value={branch.value}>
                    {branch.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="student-year">Admission Year</Label>
            <Input
              id="student-year"
              type="number"
              value={formData.year}
              onChange={(e) => setFormData({ ...formData, year: parseInt(e.target.value) })}
              placeholder="2024"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="student-gender">Gender</Label>
            <Select value={formData.gender} onValueChange={(value) => setFormData({ ...formData, gender: value })}>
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
          <div className="space-y-2">
            <Label htmlFor="student-password">Password (Optional)</Label>
            <Input
              id="student-password"
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              placeholder="Auto-generated if empty"
            />
          </div>
        </div>
        <Button 
          onClick={() => createUser('student')} 
          disabled={creating || !formData.full_name || !formData.branch || !formData.gender}
          className="w-full"
        >
          {creating ? 'Creating...' : 'Create Student'}
        </Button>
      </CardContent>
    </Card>
  );

  const renderFacultyForm = () => (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserPlus className="h-5 w-5" />
          Create Faculty
        </CardTitle>
        <CardDescription>
          Add new faculty members with optional roles
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="faculty-name">Full Name</Label>
            <Input
              id="faculty-name"
              value={formData.full_name}
              onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
              placeholder="Enter faculty name"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="faculty-branch">Department</Label>
            <Select value={formData.branch} onValueChange={(value) => setFormData({ ...formData, branch: value })}>
              <SelectTrigger>
                <SelectValue placeholder="Select department" />
              </SelectTrigger>
              <SelectContent>
                {BRANCHES.map((branch) => (
                  <SelectItem key={branch.value} value={branch.value}>
                    {branch.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="faculty-year">Joining Year</Label>
            <Input
              id="faculty-year"
              type="number"
              value={formData.year_joined}
              onChange={(e) => setFormData({ ...formData, year_joined: parseInt(e.target.value) })}
              placeholder="2024"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="faculty-gender">Gender</Label>
            <Select value={formData.gender} onValueChange={(value) => setFormData({ ...formData, gender: value })}>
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
          <div className="space-y-2">
            <Label htmlFor="faculty-password">Password (Optional)</Label>
            <Input
              id="faculty-password"
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              placeholder="Auto-generated if empty"
            />
          </div>
        </div>
        <Button 
          onClick={() => createUser('faculty')} 
          disabled={creating || !formData.full_name || !formData.branch || !formData.gender}
          className="w-full"
        >
          {creating ? 'Creating...' : 'Create Faculty'}
        </Button>
      </CardContent>
    </Card>
  );

  const renderStaffForm = () => (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserPlus className="h-5 w-5" />
          Create Staff
        </CardTitle>
        <CardDescription>
          Add new staff members by occupation
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="staff-name">Full Name</Label>
            <Input
              id="staff-name"
              value={formData.full_name}
              onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
              placeholder="Enter staff name"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="staff-occupation">Occupation</Label>
            <Select value={formData.occupation} onValueChange={(value) => setFormData({ ...formData, occupation: value })}>
              <SelectTrigger>
                <SelectValue placeholder="Select occupation" />
              </SelectTrigger>
              <SelectContent>
                {OCCUPATIONS.map((occupation) => (
                  <SelectItem key={occupation.value} value={occupation.value}>
                    {occupation.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="staff-year">Joining Year</Label>
            <Input
              id="staff-year"
              type="number"
              value={formData.year_joined}
              onChange={(e) => setFormData({ ...formData, year_joined: parseInt(e.target.value) })}
              placeholder="2024"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="staff-gender">Gender</Label>
            <Select value={formData.gender} onValueChange={(value) => setFormData({ ...formData, gender: value })}>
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
          <div className="space-y-2">
            <Label htmlFor="staff-password">Password (Optional)</Label>
            <Input
              id="staff-password"
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              placeholder="Auto-generated if empty"
            />
          </div>
        </div>
        <Button 
          onClick={() => createUser('staff')} 
          disabled={creating || !formData.full_name || !formData.occupation || !formData.gender}
          className="w-full"
        >
          {creating ? 'Creating...' : 'Create Staff'}
        </Button>
      </CardContent>
    </Card>
  );

  const renderSubAdminForm = () => (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Settings className="h-5 w-5" />
          Create Sub-Admin
        </CardTitle>
        <CardDescription>
          Create sub-administrators with specific module access
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="subadmin-name">Full Name</Label>
            <Input
              id="subadmin-name"
              value={formData.full_name}
              onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
              placeholder="Enter sub-admin name"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="subadmin-year">Year</Label>
            <Input
              id="subadmin-year"
              type="number"
              value={formData.year_joined}
              onChange={(e) => setFormData({ ...formData, year_joined: parseInt(e.target.value) })}
              placeholder="2024"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="subadmin-gender">Gender</Label>
            <Select value={formData.gender} onValueChange={(value) => setFormData({ ...formData, gender: value })}>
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
          <div className="space-y-2">
            <Label htmlFor="subadmin-password">Password (Optional)</Label>
            <Input
              id="subadmin-password"
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              placeholder="Auto-generated if empty"
            />
          </div>
        </div>
        
        <div className="space-y-3">
          <Label>Module Access Permissions</Label>
          <div className="grid grid-cols-2 gap-2">
            {MODULES.map((module) => (
              <div key={module} className="flex items-center space-x-2">
                <Checkbox
                  id={module}
                  checked={formData.module_access?.includes(module)}
                  onCheckedChange={(checked) => {
                    if (checked) {
                      setFormData({
                        ...formData,
                        module_access: [...(formData.module_access || []), module]
                      });
                    } else {
                      setFormData({
                        ...formData,
                        module_access: formData.module_access?.filter(m => m !== module) || []
                      });
                    }
                  }}
                />
                <Label htmlFor={module} className="text-sm capitalize">
                  {module.replace('_', ' ')}
                </Label>
              </div>
            ))}
          </div>
        </div>
        
        <Button 
          onClick={() => createUser('sub_admin')} 
          disabled={creating || !formData.full_name || !formData.gender}
          className="w-full"
        >
          {creating ? 'Creating...' : 'Create Sub-Admin'}
        </Button>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Users className="h-6 w-6" />
        <h1 className="text-2xl font-bold">User Management</h1>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="students">Students</TabsTrigger>
          <TabsTrigger value="faculty">Faculty</TabsTrigger>
          <TabsTrigger value="staff">Staff</TabsTrigger>
          <TabsTrigger value="sub-admins">Sub-Admins</TabsTrigger>
        </TabsList>

        <TabsContent value="students" className="space-y-4">
          {renderStudentForm()}
        </TabsContent>

        <TabsContent value="faculty" className="space-y-4">
          {renderFacultyForm()}
        </TabsContent>

        <TabsContent value="staff" className="space-y-4">
          {renderStaffForm()}
        </TabsContent>

        <TabsContent value="sub-admins" className="space-y-4">
          {renderSubAdminForm()}
        </TabsContent>
      </Tabs>
    </div>
  );
};